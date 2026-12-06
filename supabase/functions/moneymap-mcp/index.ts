import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";

const PROTOCOL_VERSION = "2025-03-26";
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-api-key, apikey, content-type, mcp-session-id, mcp-protocol-version",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Expose-Headers": "MCP-Protocol-Version, Mcp-Session-Id",
  "MCP-Protocol-Version": PROTOCOL_VERSION,
  "Content-Type": "application/json",
};

type AuthenticatedAgent = {
  workspace_id: string;
  agent_id: string;
  agent_key: string;
  display_name: string;
  allowed_scopes: string[];
  access_mode: "read_only" | "intake";
};

const toolDefinitions = [
  {
    name: "search_network",
    scope: "network.read",
    description: "جست‌وجوی اشخاص و سازمان‌های شبکه بر اساس نام، فرد کلیدی، نقش اکوسیستم، حوزه فعالیت یا کشور. فقط داده‌های عمومی و داخلی همان فضای کاری برگردانده می‌شوند.",
    inputSchema: { type: "object", properties: {
      query: { type: "string", description: "نام شخص، سازمان، فرد کلیدی یا عبارت جست‌وجو" },
      entity_type: { type: "string", enum: ["person", "organization"] },
      sector_query: { type: "string" },
      country_code: { type: "string", description: "کد دوحرفی کشور مانند IR یا AF" },
      limit: { type: "integer", minimum: 1, maximum: 100 },
      offset: { type: "integer", minimum: 0 }
    } }
  },
  {
    name: "get_entity_profile",
    scope: "network.read",
    description: "دریافت پرونده کامل یک شخص یا سازمان شامل مشخصات، افراد کلیدی، نقش‌های اکوسیستم، حوزه‌ها، موقعیت‌ها، ارجاعات و گزاره‌های منبع‌دار.",
    inputSchema: { type: "object", properties: { entity_id: { type: "string" } }, required: ["entity_id"] }
  },
  {
    name: "search_market_signals",
    scope: "market.read",
    description: "جست‌وجوی سیگنال‌های عرضه و تقاضا بر اساس محصول، کد HS، کشور و نوع سیگنال. وضعیت اعتبارسنجی همیشه همراه نتیجه برگردانده می‌شود.",
    inputSchema: { type: "object", properties: {
      query: { type: "string" },
      signal_type: { type: "string", enum: ["demand", "supply"] },
      hs_code: { type: "string" },
      country_code: { type: "string" },
      limit: { type: "integer", minimum: 1, maximum: 100 },
      offset: { type: "integer", minimum: 0 }
    } }
  },
  {
    name: "search_market_opportunities",
    scope: "market.read",
    description: "جست‌وجوی فرضیه‌ها و فرصت‌های بازار همراه با وضعیت اعتبارسنجی، شواهد و گام بعدی. فرضیه پژوهشی به‌عنوان تقاضای قطعی معرفی نمی‌شود.",
    inputSchema: { type: "object", properties: {
      query: { type: "string" },
      opportunity_type: { type: "string" },
      validation_status: { type: "string" },
      limit: { type: "integer", minimum: 1, maximum: 100 },
      offset: { type: "integer", minimum: 0 }
    } }
  },
  {
    name: "search_sources",
    scope: "sources.read",
    description: "جست‌وجوی منابع و اسناد ثبت‌شده در فضای کاری؛ فراداده منبع و پیوند قابل استناد را برمی‌گرداند.",
    inputSchema: { type: "object", properties: {
      query: { type: "string" },
      limit: { type: "integer", minimum: 1, maximum: 100 },
      offset: { type: "integer", minimum: 0 }
    } }
  },
  {
    name: "create_research_task",
    scope: "tasks.create",
    description: "ایجاد تسک پژوهشی یا غنی‌سازی داده در صف Agentها. این ابزار داده اصلی را تغییر نمی‌دهد؛ فقط یک اجرای قابل پیگیری ایجاد می‌کند.",
    inputSchema: { type: "object", properties: {
      task_type: { type: "string", enum: ["research_company", "research_person", "research_sector", "market_scan", "profile_enrichment", "other"] },
      summary: { type: "string" },
      payload: { type: "object" },
      requested_channel: { type: "string", enum: ["panel", "telegram", "mcp", "system"] },
      requester_external_id: { type: "string" },
      requester_label: { type: "string" },
      idempotency_key: { type: "string" }
    }, required: ["task_type", "summary"] }
  },
  {
    name: "list_agent_tasks",
    scope: "tasks.read",
    description: "مشاهده صف تسک‌های همین Agent در فضای کاری، شامل وضعیت، خلاصه ورودی و نتیجه.",
    inputSchema: { type: "object", properties: {
      status: { type: "string", enum: ["queued", "running", "succeeded", "failed", "cancelled"] },
      limit: { type: "integer", minimum: 1, maximum: 100 },
      offset: { type: "integer", minimum: 0 }
    } }
  },
  {
    name: "complete_agent_task",
    scope: "tasks.update",
    description: "ثبت نتیجه یا خطای یک تسک که به همین Agent تعلق دارد.",
    inputSchema: { type: "object", properties: {
      task_id: { type: "string" },
      status: { type: "string", enum: ["succeeded", "failed"] },
      output_summary: { type: "string" },
      error_summary: { type: "string" },
      result_json: { type: "object" }
    }, required: ["task_id", "status"] }
  },
  {
    name: "propose_entity_update",
    scope: "profile.propose",
    description: "ثبت پیشنهاد تغییر در پرونده شخص یا سازمان. پیشنهاد تا زمان تأیید مالک یا مدیر اجرا نمی‌شود.",
    inputSchema: { type: "object", properties: {
      task_id: { type: "string" },
      target_entity_id: { type: "string" },
      action_type: { type: "string", enum: ["add_key_person", "add_ecosystem_role", "link_source", "add_entity_fact"] },
      proposed_payload: { type: "object" }
    }, required: ["task_id", "target_entity_id", "action_type", "proposed_payload"] }
  },
  {
    name: "execute_approved_action",
    scope: "profile.apply.approved",
    description: "اجرای یک پیشنهاد فقط در صورتی که مالک یا مدیر آن را در پنل تأیید کرده باشد. اقدام تأییدنشده قابل اجرا نیست.",
    inputSchema: { type: "object", properties: { action_id: { type: "string" } }, required: ["action_id"] }
  }
] as const;

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

function rpcError(id: unknown, code: number, message: string): Response {
  return jsonResponse({ jsonrpc: "2.0", id: id ?? null, error: { code, message } });
}

function getAdminClient(): SupabaseClient {
  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceKey) throw new Error("Server database credentials are not configured.");
  return createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
}

function ensureNoError<T>(result: { data: T | null; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message);
  return result.data as T;
}

function safeTerm(value: unknown, max = 160): string {
  return String(value ?? "").trim().replace(/[%_,]/g, " ").replace(/\s+/g, " ").slice(0, max);
}

function pageArgs(args: Record<string, unknown>) {
  return {
    limit: Math.max(1, Math.min(100, Number(args.limit ?? 30) || 30)),
    offset: Math.max(0, Math.min(5000, Number(args.offset ?? 0) || 0))
  };
}

function unique(values: string[]): string[] {
  return [...new Set(values.filter(Boolean))];
}

async function authenticateAgent(req: Request): Promise<{ db: SupabaseClient; agent: AuthenticatedAgent } | null> {
  const auth = req.headers.get("authorization") ?? "";
  const bearer = auth.toLowerCase().startsWith("bearer ") ? auth.slice(7).trim() : "";
  const supplied = bearer || (req.headers.get("x-api-key") ?? "").trim();
  if (!supplied || supplied.length < 24 || supplied.length > 512) return null;

  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(supplied)));
  const tokenHash = Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("");
  const db = getAdminClient();

  const credentialResult = await db.from("agent_credentials")
    .select("id,workspace_id,agent_id,expires_at,revoked_at")
    .eq("token_hash", tokenHash)
    .is("revoked_at", null)
    .maybeSingle();
  if (credentialResult.error || !credentialResult.data) return null;

  const credential = credentialResult.data as any;
  if (credential.expires_at && new Date(credential.expires_at).getTime() <= Date.now()) return null;

  const agentResult = await db.from("agent_registry")
    .select("id,workspace_id,agent_key,display_name,allowed_scopes,status,access_mode")
    .eq("workspace_id", credential.workspace_id)
    .eq("id", credential.agent_id)
    .eq("status", "active")
    .maybeSingle();
  if (agentResult.error || !agentResult.data) return null;

  const row = agentResult.data as any;
  await db.from("agent_credentials").update({ last_used_at: new Date().toISOString() }).eq("id", credential.id);

  return {
    db,
    agent: {
      workspace_id: row.workspace_id,
      agent_id: row.id,
      agent_key: row.agent_key,
      display_name: row.display_name,
      allowed_scopes: Array.isArray(row.allowed_scopes) ? row.allowed_scopes : [],
      access_mode: row.access_mode
    }
  };
}

async function logToolCall(
  db: SupabaseClient,
  agent: AuthenticatedAgent,
  toolName: string,
  requestId: unknown,
  args: Record<string, unknown>,
  status: "OK" | "ERROR",
  elapsedMs: number,
  summary?: string,
  errorMessage?: string
) {
  try {
    await db.from("agent_execution_logs").insert({
      workspace_id: agent.workspace_id,
      agent_id: agent.agent_id,
      agent_name: agent.agent_key,
      tool_name: toolName,
      request_id: requestId == null ? null : String(requestId),
      argument_keys: Object.keys(args ?? {}),
      status,
      latency_ms: Math.max(0, Math.round(elapsedMs)),
      result_summary: summary?.slice(0, 500) ?? null,
      error_message: errorMessage?.slice(0, 800) ?? null
    });
  } catch {
    // Audit logging must not break the MCP response.
  }
}

async function searchNetwork(db: SupabaseClient, agent: AuthenticatedAgent, args: Record<string, unknown>) {
  const { limit, offset } = pageArgs(args);
  const term = safeTerm(args.query);
  const sectorTerm = safeTerm(args.sector_query);
  const countryCode = safeTerm(args.country_code, 2).toUpperCase();
  const entityType = ["person", "organization"].includes(String(args.entity_type)) ? String(args.entity_type) : "";

  const filters: string[][] = [];
  if (term) {
    const [names, people, roles] = await Promise.all([
      db.from("entities").select("id").eq("workspace_id", agent.workspace_id).eq("status", "active")
        .in("visibility", ["public", "internal"]).ilike("display_name", `%${term}%`),
      db.from("entity_key_people").select("entity_id").eq("workspace_id", agent.workspace_id)
        .in("visibility", ["public", "internal"]).ilike("person_name", `%${term}%`),
      db.from("entity_ecosystem_roles").select("entity_id").eq("workspace_id", agent.workspace_id)
        .in("visibility", ["public", "internal"]).ilike("role_description", `%${term}%`)
    ]);
    const ids = unique([
      ...((ensureNoError(names) ?? []) as any[]).map((x) => x.id),
      ...((ensureNoError(people) ?? []) as any[]).map((x) => x.entity_id),
      ...((ensureNoError(roles) ?? []) as any[]).map((x) => x.entity_id)
    ]);
    if (!ids.length) return { rows: [], page: { limit, offset, returned: 0, total: 0, has_more: false } };
    filters.push(ids);
  }

  if (sectorTerm) {
    const sectorResult = await db.from("sectors").select("id").eq("workspace_id", agent.workspace_id)
      .eq("status", "active").ilike("name_fa", `%${sectorTerm}%`);
    const sectorIds = ((ensureNoError(sectorResult) ?? []) as any[]).map((x) => x.id);
    if (!sectorIds.length) return { rows: [], page: { limit, offset, returned: 0, total: 0, has_more: false } };
    const linkResult = await db.from("entity_sector_links").select("entity_id")
      .eq("workspace_id", agent.workspace_id).in("sector_id", sectorIds);
    const ids = unique(((ensureNoError(linkResult) ?? []) as any[]).map((x) => x.entity_id));
    if (!ids.length) return { rows: [], page: { limit, offset, returned: 0, total: 0, has_more: false } };
    filters.push(ids);
  }

  if (countryCode) {
    const locationResult = await db.from("entity_locations").select("entity_id")
      .eq("workspace_id", agent.workspace_id).eq("country_code", countryCode)
      .in("visibility", ["public", "internal"]);
    const ids = unique(((ensureNoError(locationResult) ?? []) as any[]).map((x) => x.entity_id));
    if (!ids.length) return { rows: [], page: { limit, offset, returned: 0, total: 0, has_more: false } };
    filters.push(ids);
  }

  let allowedIds: string[] | null = null;
  if (filters.length) {
    allowedIds = filters.reduce((acc, next) => acc.filter((id) => next.includes(id)));
    if (!allowedIds.length) return { rows: [], page: { limit, offset, returned: 0, total: 0, has_more: false } };
  }

  let query = db.from("entities")
    .select("id,entity_type,display_name,status,visibility,created_at", { count: "exact" })
    .eq("workspace_id", agent.workspace_id)
    .eq("status", "active")
    .in("visibility", ["public", "internal"])
    .order("display_name", { ascending: true })
    .range(offset, offset + limit - 1);
  if (entityType) query = query.eq("entity_type", entityType);
  if (allowedIds) query = query.in("id", allowedIds);

  const entityResult = await query;
  const entities = (ensureNoError(entityResult) ?? []) as any[];
  const ids = entities.map((x) => x.id);
  if (!ids.length) return { rows: [], page: { limit, offset, returned: 0, total: entityResult.count ?? 0, has_more: false } };

  const [peopleResult, orgResult, locationsResult, keyPeopleResult, rolesResult, linksResult] = await Promise.all([
    db.from("people").select("entity_id,professional_title").eq("workspace_id", agent.workspace_id).in("entity_id", ids),
    db.from("organizations").select("entity_id,organization_type,legal_name,trading_name,website").eq("workspace_id", agent.workspace_id).in("entity_id", ids),
    db.from("entity_locations").select("entity_id,country_code,city").eq("workspace_id", agent.workspace_id)
      .in("entity_id", ids).in("visibility", ["public", "internal"]),
    db.from("entity_key_people").select("entity_id,person_name,role_title,verification_status").eq("workspace_id", agent.workspace_id)
      .in("entity_id", ids).in("visibility", ["public", "internal"]).order("sort_order"),
    db.from("entity_ecosystem_roles").select("entity_id,role_description,verification_status").eq("workspace_id", agent.workspace_id)
      .in("entity_id", ids).in("visibility", ["public", "internal"]).order("sort_order"),
    db.from("entity_sector_links").select("entity_id,sector_id,activity_role,verification_status").eq("workspace_id", agent.workspace_id).in("entity_id", ids)
  ]);
  const people = (ensureNoError(peopleResult) ?? []) as any[];
  const organizations = (ensureNoError(orgResult) ?? []) as any[];
  const locations = (ensureNoError(locationsResult) ?? []) as any[];
  const keyPeople = (ensureNoError(keyPeopleResult) ?? []) as any[];
  const roles = (ensureNoError(rolesResult) ?? []) as any[];
  const sectorLinks = (ensureNoError(linksResult) ?? []) as any[];
  const sectorIds = unique(sectorLinks.map((x) => x.sector_id));
  const sectorsResult = sectorIds.length
    ? await db.from("sectors").select("id,name_fa").eq("workspace_id", agent.workspace_id).in("id", sectorIds)
    : { data: [], error: null };
  const sectors = (ensureNoError(sectorsResult) ?? []) as any[];

  const by = (rows: any[], key: string, id: string) => rows.filter((x) => x[key] === id);
  const rows = entities.map((entity) => {
    const person = people.find((x) => x.entity_id === entity.id);
    const organization = organizations.find((x) => x.entity_id === entity.id);
    return {
      id: entity.id,
      display_name: entity.display_name,
      entity_type: entity.entity_type,
      status: entity.status,
      professional_title: person?.professional_title ?? null,
      organization_type: organization?.organization_type ?? null,
      legal_name: organization?.legal_name ?? null,
      trading_name: organization?.trading_name ?? null,
      website: organization?.website ?? null,
      locations: by(locations, "entity_id", entity.id),
      key_people: by(keyPeople, "entity_id", entity.id),
      ecosystem_roles: by(roles, "entity_id", entity.id),
      sectors: by(sectorLinks, "entity_id", entity.id).map((link) => ({
        ...link, name_fa: sectors.find((s) => s.id === link.sector_id)?.name_fa ?? null
      }))
    };
  });

  return {
    rows,
    page: {
      limit, offset, returned: rows.length, total: entityResult.count ?? null,
      has_more: entityResult.count == null ? rows.length === limit : offset + rows.length < entityResult.count
    }
  };
}

async function getEntityProfile(db: SupabaseClient, agent: AuthenticatedAgent, args: Record<string, unknown>) {
  const entityId = String(args.entity_id ?? "");
  if (!entityId) throw new Error("entity_id_required");

  const entityResult = await db.from("entities")
    .select("id,entity_type,display_name,status,visibility,created_at")
    .eq("workspace_id", agent.workspace_id).eq("id", entityId)
    .in("visibility", ["public", "internal"]).maybeSingle();
  const entity = ensureNoError(entityResult) as any;
  if (!entity) throw new Error("entity_not_found_or_not_visible");

  const [personResult, orgResult, factsResult, keyPeopleResult, rolesResult, citationsResult, locationsResult, sectorLinksResult] = await Promise.all([
    db.from("people").select("first_name,last_name,professional_title,business_bio").eq("workspace_id", agent.workspace_id).eq("entity_id", entityId).maybeSingle(),
    db.from("organizations").select("legal_name,trading_name,organization_type,website,description").eq("workspace_id", agent.workspace_id).eq("entity_id", entityId).maybeSingle(),
    db.from("entity_facts").select("fact_key,value_json,source_id,verification_status,visibility,confidence,notes,observed_at")
      .eq("workspace_id", agent.workspace_id).eq("entity_id", entityId).in("visibility", ["public", "internal"])
      .neq("fact_key", "partner_profile").order("observed_at", { ascending: false }),
    db.from("entity_key_people").select("id,person_name,role_title,source_id,verification_status,confidence")
      .eq("workspace_id", agent.workspace_id).eq("entity_id", entityId).in("visibility", ["public", "internal"]).order("sort_order"),
    db.from("entity_ecosystem_roles").select("id,role_category,role_description,source_id,verification_status,confidence")
      .eq("workspace_id", agent.workspace_id).eq("entity_id", entityId).in("visibility", ["public", "internal"]).order("sort_order"),
    db.from("entity_source_links").select("id,source_id,citation_number,context")
      .eq("workspace_id", agent.workspace_id).eq("entity_id", entityId).order("citation_number"),
    db.from("entity_locations").select("country_code,province,city,address_text,precision,location_type")
      .eq("workspace_id", agent.workspace_id).eq("entity_id", entityId).in("visibility", ["public", "internal"]),
    db.from("entity_sector_links").select("sector_id,activity_role,verification_status,is_primary")
      .eq("workspace_id", agent.workspace_id).eq("entity_id", entityId)
  ]);

  const facts = ensureNoError(factsResult) ?? [];
  const keyPeople = ensureNoError(keyPeopleResult) ?? [];
  const roles = ensureNoError(rolesResult) ?? [];
  const citations = ensureNoError(citationsResult) ?? [];
  const locations = ensureNoError(locationsResult) ?? [];
  const sectorLinks = ensureNoError(sectorLinksResult) ?? [];
  const sourceIds = unique([
    ...facts.map((x: any) => x.source_id),
    ...keyPeople.map((x: any) => x.source_id),
    ...roles.map((x: any) => x.source_id),
    ...citations.map((x: any) => x.source_id)
  ]);
  const sectorIds = unique(sectorLinks.map((x: any) => x.sector_id));
  const [sourcesResult, sectorsResult] = await Promise.all([
    sourceIds.length ? db.from("sources").select("id,title,publisher,url,access_level").eq("workspace_id", agent.workspace_id)
      .in("id", sourceIds).in("access_level", ["public", "internal"]) : { data: [], error: null },
    sectorIds.length ? db.from("sectors").select("id,name_fa,code").eq("workspace_id", agent.workspace_id).in("id", sectorIds) : { data: [], error: null }
  ]);
  const sources = ensureNoError(sourcesResult) ?? [];
  const sectors = ensureNoError(sectorsResult) ?? [];
  const sourceMap = new Map((sources as any[]).map((x) => [x.id, x]));
  const sectorMap = new Map((sectors as any[]).map((x) => [x.id, x]));

  return {
    entity,
    person: ensureNoError(personResult),
    organization: ensureNoError(orgResult),
    key_people: keyPeople,
    ecosystem_roles: roles,
    citations: citations.map((x: any) => ({ ...x, source: sourceMap.get(x.source_id) ?? null })),
    locations,
    sectors: sectorLinks.map((x: any) => ({ ...x, sector: sectorMap.get(x.sector_id) ?? null })),
    facts: facts.map((x: any) => ({ ...x, source: sourceMap.get(x.source_id) ?? null }))
  };
}

async function searchMarketSignals(db: SupabaseClient, agent: AuthenticatedAgent, args: Record<string, unknown>) {
  const { limit, offset } = pageArgs(args);
  const term = safeTerm(args.query);
  let query = db.from("market_signals")
    .select("id,entity_id,signal_type,product_name,normalized_product,hs_code,country_code,city,quantity,unit,notes,status,verification_status,confidence,source_id,valid_from,valid_to", { count: "exact" })
    .eq("workspace_id", agent.workspace_id)
    .in("visibility", ["public", "internal"])
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);
  if (args.signal_type) query = query.eq("signal_type", String(args.signal_type));
  if (args.hs_code) query = query.ilike("hs_code", `%${safeTerm(args.hs_code, 30)}%`);
  if (args.country_code) query = query.eq("country_code", safeTerm(args.country_code, 2).toUpperCase());
  if (term) query = query.ilike("product_name", `%${term}%`);
  const result = await query;
  const rows = ensureNoError(result) ?? [];
  const entityIds = unique((rows as any[]).map((x) => x.entity_id));
  const sourceIds = unique((rows as any[]).map((x) => x.source_id));
  const [entitiesResult, sourcesResult] = await Promise.all([
    entityIds.length ? db.from("entities").select("id,display_name").eq("workspace_id", agent.workspace_id).in("id", entityIds) : { data: [], error: null },
    sourceIds.length ? db.from("sources").select("id,title,url").eq("workspace_id", agent.workspace_id).in("id", sourceIds).in("access_level", ["public", "internal"]) : { data: [], error: null }
  ]);
  const entities = ensureNoError(entitiesResult) ?? [];
  const sources = ensureNoError(sourcesResult) ?? [];
  return {
    rows: (rows as any[]).map((x) => ({
      ...x,
      entity_name: (entities as any[]).find((e) => e.id === x.entity_id)?.display_name ?? null,
      source: (sources as any[]).find((s) => s.id === x.source_id) ?? null
    })),
    page: { limit, offset, returned: rows.length, total: result.count ?? null, has_more: result.count == null ? rows.length === limit : offset + rows.length < result.count }
  };
}

async function searchMarketOpportunities(db: SupabaseClient, agent: AuthenticatedAgent, args: Record<string, unknown>) {
  const { limit, offset } = pageArgs(args);
  const term = safeTerm(args.query);
  let query = db.from("market_opportunities")
    .select("id,title,opportunity_type,geography,summary,evidence,linked_entity_ids,source_numbers,priority_label,validation_status,next_steps,source_id,created_at", { count: "exact" })
    .eq("workspace_id", agent.workspace_id)
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);
  if (term) query = query.ilike("title", `%${term}%`);
  if (args.opportunity_type) query = query.eq("opportunity_type", String(args.opportunity_type));
  if (args.validation_status) query = query.eq("validation_status", String(args.validation_status));
  const result = await query;
  const rows = ensureNoError(result) ?? [];
  return { rows, page: { limit, offset, returned: rows.length, total: result.count ?? null, has_more: result.count == null ? rows.length === limit : offset + rows.length < result.count } };
}

async function searchSources(db: SupabaseClient, agent: AuthenticatedAgent, args: Record<string, unknown>) {
  const { limit, offset } = pageArgs(args);
  const term = safeTerm(args.query);
  let query = db.from("sources")
    .select("id,title,publisher,url,source_type,access_level,published_at,notes,created_at", { count: "exact" })
    .eq("workspace_id", agent.workspace_id)
    .in("access_level", ["public", "internal"])
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);
  if (term) query = query.ilike("title", `%${term}%`);
  const result = await query;
  const rows = ensureNoError(result) ?? [];
  return { rows, page: { limit, offset, returned: rows.length, total: result.count ?? null, has_more: result.count == null ? rows.length === limit : offset + rows.length < result.count } };
}

async function createResearchTask(db: SupabaseClient, agent: AuthenticatedAgent, args: Record<string, unknown>) {
  const taskType = String(args.task_type ?? "");
  const allowedTypes = ["research_company", "research_person", "research_sector", "market_scan", "profile_enrichment", "other"];
  if (!allowedTypes.includes(taskType)) throw new Error("unsupported_task_type");
  const summary = String(args.summary ?? "").trim().slice(0, 2000);
  if (!summary) throw new Error("task_summary_required");
  const idempotencyKey = safeTerm(args.idempotency_key, 120);
  if (idempotencyKey) {
    const existing = await db.from("agent_runs").select("id,status,input_summary,created_at")
      .eq("workspace_id", agent.workspace_id).eq("agent_id", agent.agent_id)
      .eq("idempotency_key", idempotencyKey).maybeSingle();
    if (existing.error) throw new Error(existing.error.message);
    if (existing.data) return { ...existing.data, reused_existing: true };
  }
  const channel = ["panel", "telegram", "mcp", "system"].includes(String(args.requested_channel))
    ? String(args.requested_channel) : "mcp";
  const payload = args.payload && typeof args.payload === "object" && !Array.isArray(args.payload) ? args.payload : {};
  const insertResult = await db.from("agent_runs").insert({
    workspace_id: agent.workspace_id,
    agent_id: agent.agent_id,
    task_type: taskType,
    status: "queued",
    input_summary: summary,
    task_payload: payload,
    idempotency_key: idempotencyKey || null,
    requested_channel: channel,
    requested_by_agent: agent.agent_key,
    requester_external_id: safeTerm(args.requester_external_id, 160) || null,
    requester_label: safeTerm(args.requester_label, 160) || null
  }).select("id,status,task_type,input_summary,created_at").single();
  return ensureNoError(insertResult);
}

async function listAgentTasks(db: SupabaseClient, agent: AuthenticatedAgent, args: Record<string, unknown>) {
  const { limit, offset } = pageArgs(args);
  let query = db.from("agent_runs")
    .select("id,task_type,status,input_summary,output_summary,error_summary,task_payload,result_json,requested_channel,requester_external_id,requester_label,created_at,started_at,completed_at", { count: "exact" })
    .eq("workspace_id", agent.workspace_id)
    .eq("agent_id", agent.agent_id)
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);
  if (args.status) query = query.eq("status", String(args.status));
  const result = await query;
  const rows = ensureNoError(result) ?? [];
  return { rows, page: { limit, offset, returned: rows.length, total: result.count ?? null, has_more: result.count == null ? rows.length === limit : offset + rows.length < result.count } };
}

async function completeAgentTask(db: SupabaseClient, agent: AuthenticatedAgent, args: Record<string, unknown>) {
  const taskId = String(args.task_id ?? "");
  const status = String(args.status ?? "");
  if (!taskId || !["succeeded", "failed"].includes(status)) throw new Error("task_id_and_terminal_status_required");
  const resultJson = args.result_json && typeof args.result_json === "object" && !Array.isArray(args.result_json) ? args.result_json : null;
  const updateResult = await db.from("agent_runs").update({
    status,
    output_summary: safeTerm(args.output_summary, 2000) || null,
    error_summary: safeTerm(args.error_summary, 2000) || null,
    result_json: resultJson,
    completed_at: new Date().toISOString()
  }).eq("workspace_id", agent.workspace_id)
    .eq("agent_id", agent.agent_id)
    .eq("id", taskId)
    .in("status", ["queued", "running"])
    .select("id,status,output_summary,error_summary,completed_at")
    .maybeSingle();
  const row = ensureNoError(updateResult);
  if (!row) throw new Error("task_not_found_or_not_owned_or_already_finished");
  return row;
}

async function proposeEntityUpdate(db: SupabaseClient, agent: AuthenticatedAgent, args: Record<string, unknown>) {
  const taskId = String(args.task_id ?? "");
  const entityId = String(args.target_entity_id ?? "");
  const actionType = String(args.action_type ?? "");
  const payload = args.proposed_payload && typeof args.proposed_payload === "object" && !Array.isArray(args.proposed_payload)
    ? args.proposed_payload : null;
  const allowedActions = ["add_key_person", "add_ecosystem_role", "link_source", "add_entity_fact"];
  if (!taskId || !entityId || !payload || !allowedActions.includes(actionType)) throw new Error("invalid_proposal");
  const [entityResult, taskResult] = await Promise.all([
    db.from("entities").select("id").eq("workspace_id", agent.workspace_id).eq("id", entityId).maybeSingle(),
    db.from("agent_runs").select("id").eq("workspace_id", agent.workspace_id).eq("id", taskId).eq("agent_id", agent.agent_id).maybeSingle()
  ]);
  if (!ensureNoError(entityResult)) throw new Error("target_entity_not_found");
  if (!ensureNoError(taskResult)) throw new Error("task_not_found_or_not_owned");

  const insertResult = await db.from("agent_actions").insert({
    workspace_id: agent.workspace_id,
    agent_run_id: taskId,
    target_entity_id: entityId,
    action_type: actionType,
    proposed_payload: payload,
    approval_status: "pending"
  }).select("id,action_type,approval_status,target_entity_id,created_at").single();
  return ensureNoError(insertResult);
}

async function executeApprovedAction(db: SupabaseClient, agent: AuthenticatedAgent, args: Record<string, unknown>) {
  const actionId = String(args.action_id ?? "");
  if (!actionId) throw new Error("action_id_required");
  const result = await db.rpc("execute_approved_agent_action", {
    p_workspace_id: agent.workspace_id,
    p_agent_id: agent.agent_id,
    p_action_id: actionId
  });
  return ensureNoError(result);
}

async function executeTool(db: SupabaseClient, agent: AuthenticatedAgent, name: string, args: Record<string, unknown>) {
  switch (name) {
    case "search_network": return await searchNetwork(db, agent, args);
    case "get_entity_profile": return await getEntityProfile(db, agent, args);
    case "search_market_signals": return await searchMarketSignals(db, agent, args);
    case "search_market_opportunities": return await searchMarketOpportunities(db, agent, args);
    case "search_sources": return await searchSources(db, agent, args);
    case "create_research_task": return await createResearchTask(db, agent, args);
    case "list_agent_tasks": return await listAgentTasks(db, agent, args);
    case "complete_agent_task": return await completeAgentTask(db, agent, args);
    case "propose_entity_update": return await proposeEntityUpdate(db, agent, args);
    case "execute_approved_action": return await executeApprovedAction(db, agent, args);
    default: throw new Error("tool_not_found");
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { status: 204, headers: corsHeaders });
  if (req.method !== "GET" && req.method !== "POST") return jsonResponse({ error: "method_not_allowed" }, 405);

  let authenticated: { db: SupabaseClient; agent: AuthenticatedAgent } | null = null;
  try {
    authenticated = await authenticateAgent(req);
  } catch {
    return jsonResponse({ error: "authentication_unavailable" }, 503);
  }
  if (!authenticated) return jsonResponse({ error: "unauthorized" }, 401);

  const { db, agent } = authenticated;

  if (req.method === "GET") {
    return jsonResponse({
      name: "MoneyMap MCP",
      version: "1.0.0",
      protocolVersion: PROTOCOL_VERSION,
      agent: agent.display_name,
      transport: "Streamable HTTP",
      authentication: "Bearer API key",
      tools: toolDefinitions.filter((tool) => agent.allowed_scopes.includes(tool.scope)).length
    });
  }

  let body: any;
  try {
    body = await req.json();
  } catch {
    return rpcError(null, -32700, "Invalid JSON");
  }

  const id = body?.id ?? null;
  const method = String(body?.method ?? "");
  const params = body?.params && typeof body.params === "object" ? body.params : {};

  if (method === "notifications/initialized" || (method.startsWith("notifications/") && id === null)) {
    return new Response(null, { status: 202, headers: corsHeaders });
  }

  if (method === "initialize") {
    return jsonResponse({
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: PROTOCOL_VERSION,
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: "MoneyMap MCP", version: "1.0.0" },
        instructions: "Use source-backed network data. Never present unverified facts as confirmed. Propose writes and wait for owner/admin approval."
      }
    });
  }

  if (method === "ping") return jsonResponse({ jsonrpc: "2.0", id, result: {} });

  if (method === "tools/list") {
    const tools = toolDefinitions
      .filter((tool) => agent.allowed_scopes.includes(tool.scope))
      .map(({ scope: _scope, ...tool }) => tool);
    return jsonResponse({ jsonrpc: "2.0", id, result: { tools } });
  }

  if (method === "tools/call") {
    const toolName = String(params.name ?? "");
    const tool = toolDefinitions.find((item) => item.name === toolName);
    if (!tool || !agent.allowed_scopes.includes(tool.scope)) {
      return jsonResponse({
        jsonrpc: "2.0", id,
        result: { content: [{ type: "text", text: "این ابزار برای این Agent مجاز نیست." }], isError: true }
      });
    }
    const args = params.arguments && typeof params.arguments === "object" && !Array.isArray(params.arguments)
      ? params.arguments as Record<string, unknown> : {};
    const started = Date.now();
    try {
      const result = await executeTool(db, agent, toolName, args);
      await logToolCall(db, agent, toolName, id, args, "OK", Date.now() - started, JSON.stringify(result));
      return jsonResponse({
        jsonrpc: "2.0", id,
        result: { content: [{ type: "text", text: JSON.stringify(result) }], isError: false }
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "tool_execution_failed";
      await logToolCall(db, agent, toolName, id, args, "ERROR", Date.now() - started, undefined, message);
      return jsonResponse({
        jsonrpc: "2.0", id,
        result: { content: [{ type: "text", text: message }], isError: true }
      });
    }
  }

  return rpcError(id, -32601, "Method not found");
});
