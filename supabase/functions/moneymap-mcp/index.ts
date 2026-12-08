import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";

const PROTOCOL_VERSION = "2026-07-28";
const APPUBOT_PROTOCOL_VERSION = "2025-11-25";
const BASE_HEADERS = {
  "Access-Control-Allow-Headers": "authorization, x-api-key, apikey, content-type, mcp-protocol-version, mcp-method, mcp-name",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Expose-Headers": "MCP-Protocol-Version",
  "MCP-Protocol-Version": PROTOCOL_VERSION,
  "Cache-Control": "no-store"
};

function requestHeaders(_req: Request): Headers { return new Headers(BASE_HEADERS); }

function originAllowed(req: Request): boolean {
  // This gateway is server-to-server. Browser origins are rejected by default
  // to prevent DNS-rebinding and accidental credential exposure.
  return !req.headers.get("origin");
}

function decodeHeaderValue(value: string): string {
  const prefix = "=?base64?";
  const suffix = "?=";
  if (value.startsWith(prefix) && value.endsWith(suffix)) {
    try {
      const decoded = atob(value.slice(prefix.length, -suffix.length));
      return new TextDecoder().decode(Uint8Array.from(decoded, (char) => char.charCodeAt(0)));
    } catch {
      return "";
    }
  }
  return value;
}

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
    description: "جست‌وجوی سراسری اشخاص و سازمان‌ها با نام، نام جایگزین، افراد کلیدی، نقش اکوسیستم، گزاره‌های ثبت‌شده، اطلاعات تماس مجاز، حوزه فعالیت و کشور؛ فقط در فضای کاری مجاز.",
    inputSchema: { type: "object", properties: {
      query: { type: "string", description: "نام، نام مستعار، شخص، نقش، شرح یا عبارت مورد جست‌وجو" },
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
    description: "دریافت پرونده کامل و منبع‌دار شخص یا سازمان شامل اطلاعات پایه، نام‌های جایگزین، راه‌های تماس، افراد کلیدی، نقش‌ها، روابط، حوزه‌ها، طبقه‌بندی‌ها، تعاملات، موقعیت‌ها، ارجاعات و گزاره‌ها.",
    inputSchema: { type: "object", properties: { entity_id: { type: "string" } }, required: ["entity_id"] }
  },
  {
    name: "search_entity_facts",
    scope: "facts.read",
    description: "جست‌وجوی گزاره‌ها و داده‌های سفارشی ثبت‌شده درباره اشخاص و سازمان‌ها؛ خروجی همراه با وضعیت راستی‌آزمایی، میزان اطمینان و منبع است.",
    inputSchema: { type: "object", properties: {
      query: { type: "string" },
      fact_key: { type: "string" },
      entity_id: { type: "string" },
      limit: { type: "integer", minimum: 1, maximum: 100 },
      offset: { type: "integer", minimum: 0 }
    } }
  },
  {
    name: "search_interactions",
    scope: "interactions.read",
    description: "جست‌وجوی جلسات، تماس‌ها، پیام‌ها، معرفی‌ها، بازدیدها و یادداشت‌های ثبت‌شده همراه با شرکت‌کنندگان و اقدامات بعدی.",
    inputSchema: { type: "object", properties: {
      query: { type: "string" },
      entity_id: { type: "string" },
      interaction_type: { type: "string", enum: ["call", "meeting", "message", "introduction", "email", "visit", "note", "other"] },
      channel: { type: "string" },
      from: { type: "string", description: "تاریخ شروع ISO 8601" },
      to: { type: "string", description: "تاریخ پایان ISO 8601" },
      limit: { type: "integer", minimum: 1, maximum: 100 },
      offset: { type: "integer", minimum: 0 }
    } }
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
    description: "جست‌وجوی فرضیه‌ها و فرصت‌های بازار همراه با شواهد، سازمان‌های مرتبط، وضعیت اعتبارسنجی و گام بعدی. فرضیه پژوهشی به‌عنوان تقاضای قطعی معرفی نمی‌شود.",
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
    name: "claim_next_agent_task",
    scope: "tasks.claim",
    description: "برداشتن اتمیک قدیمی‌ترین تسک منتظر اجرا برای همین Agent؛ وضعیت تسک را به running تغییر می‌دهد تا دو Worker یک تسک را هم‌زمان اجرا نکنند.",
    inputSchema: { type: "object", properties: {} }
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
    description: "ثبت پیشنهاد تغییر پرونده یا ایجاد شخص/سازمان جدید. پیشنهاد تا زمان تأیید مالک یا مدیر اجرا نمی‌شود.",
    inputSchema: { type: "object", properties: {
      task_id: { type: "string" },
      target_entity_id: { type: "string" },
      action_type: { type: "string", enum: ["create_entity", "add_key_person", "add_ecosystem_role", "link_source", "add_entity_fact"] },
      proposed_payload: { type: "object" }
    }, required: ["task_id", "action_type", "proposed_payload"] }
  },
  {
    name: "execute_approved_action",
    scope: "profile.apply.approved",
    description: "اجرای یک پیشنهاد فقط در صورتی که مالک یا مدیر آن را در پنل تأیید کرده باشد. اقدام تأییدنشده قابل اجرا نیست.",
    inputSchema: { type: "object", properties: { action_id: { type: "string" } }, required: ["action_id"] }
  }
] as const;

function jsonResponse(body: unknown, status = 200, headers?: HeadersInit): Response {
  const responseHeaders = new Headers({ ...BASE_HEADERS, "Content-Type": "application/json; charset=utf-8" });
  if (headers) new Headers(headers).forEach((value, key) => responseHeaders.set(key, value));
  return new Response(JSON.stringify(body), { status, headers: responseHeaders });
}

function rpcError(id: unknown, code: number, message: string, status = 200, data?: unknown, headers?: HeadersInit): Response {
  return jsonResponse({ jsonrpc: "2.0", id: id ?? null, error: { code, message, ...(data === undefined ? {} : { data }) } }, status, headers);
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
  return String(value ?? "").trim().replace(/[%,_()]/g, " ").replace(/\s+/g, " ").slice(0, max);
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
    const [names, aliases, people, roles, factsResult, contacts] = await Promise.all([
      db.from("entities").select("id").eq("workspace_id", agent.workspace_id).eq("status", "active")
        .in("visibility", ["public", "internal"]).ilike("display_name", `%${term}%`),
      db.from("entity_aliases").select("entity_id").eq("workspace_id", agent.workspace_id)
        .in("visibility", ["public", "internal"]).ilike("alias", `%${term}%`),
      db.from("entity_key_people").select("entity_id").eq("workspace_id", agent.workspace_id)
        .in("visibility", ["public", "internal"]).ilike("person_name", `%${term}%`),
      db.from("entity_ecosystem_roles").select("entity_id").eq("workspace_id", agent.workspace_id)
        .in("visibility", ["public", "internal"]).ilike("role_description", `%${term}%`),
      db.rpc("search_agent_entity_facts", {
        p_workspace_id: agent.workspace_id, p_query: term, p_fact_key: null,
        p_entity_id: null, p_limit: 100, p_offset: 0
      }),
      db.from("contact_points").select("entity_id").eq("workspace_id", agent.workspace_id)
        .in("visibility", ["public", "internal"]).ilike("value", `%${term}%`)
    ]);
    const ids = unique([
      ...((ensureNoError(names) ?? []) as any[]).map((x) => x.id),
      ...((ensureNoError(aliases) ?? []) as any[]).map((x) => x.entity_id),
      ...((ensureNoError(people) ?? []) as any[]).map((x) => x.entity_id),
      ...((ensureNoError(roles) ?? []) as any[]).map((x) => x.entity_id),
      ...((ensureNoError(factsResult) ?? []) as any[]).map((x) => x.target_entity_id),
      ...((ensureNoError(contacts) ?? []) as any[]).map((x) => x.entity_id)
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

  const [peopleResult, orgResult, locationsResult, keyPeopleResult, rolesResult, linksResult, aliasesResult] = await Promise.all([
    db.from("people").select("entity_id,professional_title").eq("workspace_id", agent.workspace_id).in("entity_id", ids),
    db.from("organizations").select("entity_id,organization_type,legal_name,trading_name,website").eq("workspace_id", agent.workspace_id).in("entity_id", ids),
    db.from("entity_locations").select("entity_id,country_code,city").eq("workspace_id", agent.workspace_id)
      .in("entity_id", ids).in("visibility", ["public", "internal"]),
    db.from("entity_key_people").select("entity_id,person_name,role_title,verification_status").eq("workspace_id", agent.workspace_id)
      .in("entity_id", ids).in("visibility", ["public", "internal"]).order("sort_order"),
    db.from("entity_ecosystem_roles").select("entity_id,role_description,verification_status").eq("workspace_id", agent.workspace_id)
      .in("entity_id", ids).in("visibility", ["public", "internal"]).order("sort_order"),
    db.from("entity_sector_links").select("entity_id,sector_id,activity_role,verification_status").eq("workspace_id", agent.workspace_id).in("entity_id", ids),
    db.from("entity_aliases").select("entity_id,alias,language,alias_type").eq("workspace_id", agent.workspace_id).in("entity_id", ids)
  ]);
  const people = (ensureNoError(peopleResult) ?? []) as any[];
  const organizations = (ensureNoError(orgResult) ?? []) as any[];
  const locations = (ensureNoError(locationsResult) ?? []) as any[];
  const keyPeople = (ensureNoError(keyPeopleResult) ?? []) as any[];
  const roles = (ensureNoError(rolesResult) ?? []) as any[];
  const sectorLinks = (ensureNoError(linksResult) ?? []) as any[];
  const aliases = (ensureNoError(aliasesResult) ?? []) as any[];
  const sectorIds = unique(sectorLinks.map((x) => x.sector_id));
  const sectorsResult = sectorIds.length
    ? await db.from("sectors").select("id,name_fa,code").eq("workspace_id", agent.workspace_id).in("id", sectorIds)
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
      aliases: by(aliases, "entity_id", entity.id),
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

  const [
    personResult, orgResult, factsResult, keyPeopleResult, rolesResult,
    citationsResult, locationsResult, sectorLinksResult, aliasesResult,
    contactsResult, relationshipsResult, classificationsResult, participantLinksResult
  ] = await Promise.all([
    db.from("people").select("first_name,last_name,professional_title,business_bio,preferred_language")
      .eq("workspace_id", agent.workspace_id).eq("entity_id", entityId).maybeSingle(),
    db.from("organizations").select("legal_name,trading_name,organization_type,website,registration_no,description")
      .eq("workspace_id", agent.workspace_id).eq("entity_id", entityId).maybeSingle(),
    db.from("entity_facts").select("fact_key,value_json,source_id,verification_status,visibility,confidence,notes,observed_at,valid_from,valid_to")
      .eq("workspace_id", agent.workspace_id).eq("entity_id", entityId).in("visibility", ["public", "internal"])
      .neq("fact_key", "partner_profile").order("observed_at", { ascending: false }),
    db.from("entity_key_people").select("id,person_name,role_title,source_id,verification_status,confidence")
      .eq("workspace_id", agent.workspace_id).eq("entity_id", entityId).in("visibility", ["public", "internal"]).order("sort_order"),
    db.from("entity_ecosystem_roles").select("id,role_category,role_description,source_id,verification_status,confidence,valid_from,valid_to")
      .eq("workspace_id", agent.workspace_id).eq("entity_id", entityId).in("visibility", ["public", "internal"]).order("sort_order"),
    db.from("entity_source_links").select("id,source_id,citation_number,context")
      .eq("workspace_id", agent.workspace_id).eq("entity_id", entityId).order("citation_number"),
    db.from("entity_locations").select("country_code,province,city,district,address_text,precision,location_type,source_id")
      .eq("workspace_id", agent.workspace_id).eq("entity_id", entityId).in("visibility", ["public", "internal"]),
    db.from("entity_sector_links").select("sector_id,activity_role,verification_status,is_primary,source_id")
      .eq("workspace_id", agent.workspace_id).eq("entity_id", entityId),
    db.from("entity_aliases").select("id,alias,language,alias_type,source_id")
      .eq("workspace_id", agent.workspace_id).eq("entity_id", entityId),
    db.from("contact_points").select("id,channel,value,label,is_primary,permission_status,verification_status,source_id")
      .eq("workspace_id", agent.workspace_id).eq("entity_id", entityId).in("visibility", ["public", "internal"]),
    db.from("entity_relationships").select("id,source_entity_id,target_entity_id,relationship_type,role_title,valid_from,valid_to,status,verification_status,confidence,source_id,notes")
      .eq("workspace_id", agent.workspace_id).eq("status", "active")
      .or(`source_entity_id.eq.${entityId},target_entity_id.eq.${entityId}`),
    db.from("entity_classifications").select("classification_id,verification_status,source_id")
      .eq("workspace_id", agent.workspace_id).eq("entity_id", entityId),
    db.from("interaction_participants").select("interaction_id,participant_role,entity_id")
      .eq("workspace_id", agent.workspace_id).eq("entity_id", entityId)
  ]);

  const facts = ensureNoError(factsResult) ?? [];
  const keyPeople = ensureNoError(keyPeopleResult) ?? [];
  const roles = ensureNoError(rolesResult) ?? [];
  const citations = ensureNoError(citationsResult) ?? [];
  const locations = ensureNoError(locationsResult) ?? [];
  const sectorLinks = ensureNoError(sectorLinksResult) ?? [];
  const aliases = ensureNoError(aliasesResult) ?? [];
  const contacts = ensureNoError(contactsResult) ?? [];
  const relationships = ensureNoError(relationshipsResult) ?? [];
  const classificationLinks = ensureNoError(classificationsResult) ?? [];
  const targetParticipantLinks = ensureNoError(participantLinksResult) ?? [];

  const relationshipOtherIds = unique(relationships.map((x: any) =>
    x.source_entity_id === entityId ? x.target_entity_id : x.source_entity_id
  ));
  const interactionIds = unique(targetParticipantLinks.map((x: any) => x.interaction_id));
  const [relationshipEntitiesResult, interactionResult, classificationRowsResult] = await Promise.all([
    relationshipOtherIds.length
      ? db.from("entities").select("id,display_name,entity_type").eq("workspace_id", agent.workspace_id)
        .in("id", relationshipOtherIds).in("visibility", ["public", "internal"])
      : { data: [], error: null },
    interactionIds.length
      ? db.from("interactions").select("id,interaction_type,occurred_at,channel,summary,outcome,next_action,next_action_at,confidentiality")
        .eq("workspace_id", agent.workspace_id).in("id", interactionIds).in("confidentiality", ["public", "internal"])
        .order("occurred_at", { ascending: false })
      : { data: [], error: null },
    classificationLinks.length
      ? db.from("classifications").select("id,group_code,code,name_fa,name_en,description")
        .eq("workspace_id", agent.workspace_id).in("id", classificationLinks.map((x: any) => x.classification_id))
      : { data: [], error: null }
  ]);
  const relationshipEntities = ensureNoError(relationshipEntitiesResult) ?? [];
  const interactions = ensureNoError(interactionResult) ?? [];
  const classificationRows = ensureNoError(classificationRowsResult) ?? [];

  const safeInteractionIds = unique((interactions as any[]).map((x) => x.id));
  const interactionParticipantsResult = safeInteractionIds.length
    ? await db.from("interaction_participants").select("interaction_id,entity_id,participant_role")
      .eq("workspace_id", agent.workspace_id).in("interaction_id", safeInteractionIds)
    : { data: [], error: null };
  const interactionParticipants = ensureNoError(interactionParticipantsResult) ?? [];
  const interactionEntityIds = unique((interactionParticipants as any[]).map((x) => x.entity_id));
  const interactionEntitiesResult = interactionEntityIds.length
    ? await db.from("entities").select("id,display_name,entity_type").eq("workspace_id", agent.workspace_id)
      .in("id", interactionEntityIds).in("visibility", ["public", "internal"])
    : { data: [], error: null };
  const interactionEntities = ensureNoError(interactionEntitiesResult) ?? [];

  const sectorIds = unique(sectorLinks.map((x: any) => x.sector_id));
  const [sourcesResult, sectorsResult] = await Promise.all([
    (() => {
      const sourceIds = unique([
        ...facts.map((x: any) => x.source_id),
        ...keyPeople.map((x: any) => x.source_id),
        ...roles.map((x: any) => x.source_id),
        ...citations.map((x: any) => x.source_id),
        ...locations.map((x: any) => x.source_id),
        ...sectorLinks.map((x: any) => x.source_id),
        ...aliases.map((x: any) => x.source_id),
        ...contacts.map((x: any) => x.source_id),
        ...relationships.map((x: any) => x.source_id),
        ...classificationLinks.map((x: any) => x.source_id)
      ]);
      return sourceIds.length
        ? db.from("sources").select("id,title,publisher,url,source_type,access_level,published_at")
          .eq("workspace_id", agent.workspace_id).in("id", sourceIds).in("access_level", ["public", "internal"])
        : Promise.resolve({ data: [], error: null });
    })(),
    sectorIds.length
      ? db.from("sectors").select("id,name_fa,code").eq("workspace_id", agent.workspace_id).in("id", sectorIds)
      : Promise.resolve({ data: [], error: null })
  ]);
  const sources = ensureNoError(sourcesResult) ?? [];
  const sectors = ensureNoError(sectorsResult) ?? [];
  const sourceMap = new Map((sources as any[]).map((x) => [x.id, x]));
  const sectorMap = new Map((sectors as any[]).map((x) => [x.id, x]));
  const relationshipEntityMap = new Map((relationshipEntities as any[]).map((x) => [x.id, x]));
  const interactionEntityMap = new Map((interactionEntities as any[]).map((x) => [x.id, x]));
  const attachVisibleSource = (row: any) => {
    const source = row.source_id ? sourceMap.get(row.source_id) ?? null : null;
    return { ...row, source_id: source ? row.source_id : null, source };
  };

  return {
    entity,
    person: ensureNoError(personResult),
    organization: ensureNoError(orgResult),
    aliases: aliases.map((x: any) => attachVisibleSource(x)),
    contacts: contacts.map((x: any) => ({
      ...attachVisibleSource(x),
      outreach_allowed: ["public_business_contact", "consented"].includes(x.permission_status)
    })),
    key_people: keyPeople.map((x: any) => ({
      ...attachVisibleSource(x),
      person_entity_id: x.person_entity_id && relationshipEntityMap.has(x.person_entity_id) ? x.person_entity_id : null
    })),
    ecosystem_roles: roles.map((x: any) => attachVisibleSource(x)),
    relationships: relationships.flatMap((x: any) => {
      const otherId = x.source_entity_id === entityId ? x.target_entity_id : x.source_entity_id;
      const other = relationshipEntityMap.get(otherId);
      return other ? [{ ...x, direction: x.source_entity_id === entityId ? "outgoing" : "incoming", other_entity: other, ...attachVisibleSource(x) }] : [];
    }),
    interactions: (interactions as any[]).map((x) => ({
      ...x,
      participants: (interactionParticipants as any[])
        .filter((p) => p.interaction_id === x.id && interactionEntityMap.has(p.entity_id))
        .map((p) => ({ ...p, entity: interactionEntityMap.get(p.entity_id) }))
    })),
    classifications: classificationLinks.map((x: any) => ({
      ...x,
      classification: (classificationRows as any[]).find((c) => c.id === x.classification_id) ?? null,
      ...attachVisibleSource(x)
    })),
    citations: citations.map((x: any) => attachVisibleSource(x)),
    locations: locations.map((x: any) => attachVisibleSource(x)),
    sectors: sectorLinks.map((x: any) => ({
      ...attachVisibleSource(x), sector: sectorMap.get(x.sector_id) ?? null
    })),
    facts: facts.map((x: any) => attachVisibleSource(x))
  };
}

async function searchEntityFacts(db: SupabaseClient, agent: AuthenticatedAgent, args: Record<string, unknown>) {
  const { limit, offset } = pageArgs(args);
  const entityId = String(args.entity_id ?? "") || null;
  const factKey = String(args.fact_key ?? "").trim().slice(0, 120) || null;
  const query = safeTerm(args.query, 180) || null;
  const result = await db.rpc("search_agent_entity_facts", {
    p_workspace_id: agent.workspace_id,
    p_query: query,
    p_fact_key: factKey,
    p_entity_id: entityId,
    p_limit: limit,
    p_offset: offset
  });
  const rows = ensureNoError(result) ?? [];
  const sourceIds = unique((rows as any[]).map((x) => x.source_id));
  const sourcesResult = sourceIds.length
    ? await db.from("sources").select("id,title,publisher,url,access_level")
      .eq("workspace_id", agent.workspace_id).in("id", sourceIds).in("access_level", ["public", "internal"])
    : { data: [], error: null };
  const sources = ensureNoError(sourcesResult) ?? [];
  return {
    rows: (rows as any[]).map((x) => {
      const source = (sources as any[]).find((s) => s.id === x.source_id) ?? null;
      return { ...x, source_id: source ? x.source_id : null, source };
    }),
    page: { limit, offset, returned: rows.length, has_more: rows.length === limit }
  };
}

async function searchInteractions(db: SupabaseClient, agent: AuthenticatedAgent, args: Record<string, unknown>) {
  const { limit, offset } = pageArgs(args);
  const term = safeTerm(args.query, 180);
  const entityId = String(args.entity_id ?? "");
  let interactionIds: string[] | null = null;

  if (entityId) {
    const visibleEntity = await db.from("entities").select("id").eq("workspace_id", agent.workspace_id)
      .eq("id", entityId).in("visibility", ["public", "internal"]).maybeSingle();
    if (!ensureNoError(visibleEntity)) throw new Error("entity_not_found_or_not_visible");
    const participantResult = await db.from("interaction_participants").select("interaction_id")
      .eq("workspace_id", agent.workspace_id).eq("entity_id", entityId);
    interactionIds = unique(((ensureNoError(participantResult) ?? []) as any[]).map((x) => x.interaction_id));
    if (!interactionIds.length) return { rows: [], page: { limit, offset, returned: 0, total: 0, has_more: false } };
  }

  let query = db.from("interactions")
    .select("id,interaction_type,occurred_at,channel,summary,outcome,next_action,next_action_at,confidentiality", { count: "exact" })
    .eq("workspace_id", agent.workspace_id)
    .in("confidentiality", ["public", "internal"])
    .order("occurred_at", { ascending: false })
    .range(offset, offset + limit - 1);
  if (interactionIds) query = query.in("id", interactionIds);
  if (args.interaction_type) query = query.eq("interaction_type", String(args.interaction_type));
  if (args.channel) query = query.ilike("channel", `%${safeTerm(args.channel, 80)}%`);
  if (args.from && !Number.isNaN(Date.parse(String(args.from)))) query = query.gte("occurred_at", String(args.from));
  if (args.to && !Number.isNaN(Date.parse(String(args.to)))) query = query.lte("occurred_at", String(args.to));
  if (term) query = query.or(`summary.ilike.%${term}%,outcome.ilike.%${term}%,next_action.ilike.%${term}%`);

  const result = await query;
  const rows = ensureNoError(result) ?? [];
  const ids = unique((rows as any[]).map((x) => x.id));
  const participantsResult = ids.length
    ? await db.from("interaction_participants").select("interaction_id,entity_id,participant_role")
      .eq("workspace_id", agent.workspace_id).in("interaction_id", ids)
    : { data: [], error: null };
  const participants = ensureNoError(participantsResult) ?? [];
  const entityIds = unique((participants as any[]).map((x) => x.entity_id));
  const entitiesResult = entityIds.length
    ? await db.from("entities").select("id,display_name,entity_type").eq("workspace_id", agent.workspace_id)
      .in("id", entityIds).in("visibility", ["public", "internal"])
    : { data: [], error: null };
  const entities = ensureNoError(entitiesResult) ?? [];
  return {
    rows: (rows as any[]).map((x) => ({
      ...x,
      participants: (participants as any[])
        .filter((p) => p.interaction_id === x.id)
        .flatMap((p) => {
          const entity = (entities as any[]).find((e) => e.id === p.entity_id);
          return entity ? [{ ...p, entity }] : [];
        })
    })),
    page: { limit, offset, returned: rows.length, total: result.count ?? null, has_more: result.count == null ? rows.length === limit : offset + rows.length < result.count }
  };
}

async function claimNextAgentTask(db: SupabaseClient, agent: AuthenticatedAgent) {
  const result = await db.rpc("claim_next_agent_task", {
    p_workspace_id: agent.workspace_id,
    p_agent_id: agent.agent_id
  });
  const task = ensureNoError(result);
  return { task: task ?? null, claimed: Boolean(task) };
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
    entityIds.length ? db.from("entities").select("id,display_name").eq("workspace_id", agent.workspace_id).in("id", entityIds).in("visibility", ["public", "internal"]) : { data: [], error: null },
    sourceIds.length ? db.from("sources").select("id,title,url").eq("workspace_id", agent.workspace_id).in("id", sourceIds).in("access_level", ["public", "internal"]) : { data: [], error: null }
  ]);
  const entities = ensureNoError(entitiesResult) ?? [];
  const sources = ensureNoError(sourcesResult) ?? [];
  const visibleEntityIds = new Set((entities as any[]).map((x) => x.id));
  const visibleRows = (rows as any[]).filter((x) => !x.entity_id || visibleEntityIds.has(x.entity_id));
  return {
    rows: visibleRows.map((x) => ({
      ...x,
      entity_name: (entities as any[]).find((e) => e.id === x.entity_id)?.display_name ?? null,
      entity_id: x.entity_id && visibleEntityIds.has(x.entity_id) ? x.entity_id : null,
      source: (sources as any[]).find((s) => s.id === x.source_id) ?? null,
      source_id: (sources as any[]).some((s) => s.id === x.source_id) ? x.source_id : null
    })),
    page: { limit, offset, returned: visibleRows.length, total: result.count ?? null, has_more: result.count == null ? visibleRows.length === limit : offset + visibleRows.length < result.count }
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
  const entityIds = unique((rows as any[]).flatMap((x) => Array.isArray(x.linked_entity_ids) ? x.linked_entity_ids : []));
  const sourceIds = unique((rows as any[]).map((x) => x.source_id));
  const [entitiesResult, sourcesResult] = await Promise.all([
    entityIds.length
      ? db.from("entities").select("id,display_name,entity_type").eq("workspace_id", agent.workspace_id)
        .in("id", entityIds).in("visibility", ["public", "internal"])
      : { data: [], error: null },
    sourceIds.length
      ? db.from("sources").select("id,title,publisher,url,access_level").eq("workspace_id", agent.workspace_id)
        .in("id", sourceIds).in("access_level", ["public", "internal"])
      : { data: [], error: null }
  ]);
  const entities = ensureNoError(entitiesResult) ?? [];
  const sources = ensureNoError(sourcesResult) ?? [];
  return {
    rows: (rows as any[]).map((x) => {
      const { linked_entity_ids: _hiddenEntityIds, ...safeOpportunity } = x;
      return {
        ...safeOpportunity,
        source_id: (sources as any[]).some((s) => s.id === x.source_id) ? x.source_id : null,
        linked_entities: (entities as any[]).filter((e) => (x.linked_entity_ids || []).includes(e.id)),
        source: (sources as any[]).find((s) => s.id === x.source_id) ?? null
      };
    }),
    page: { limit, offset, returned: rows.length, total: result.count ?? null, has_more: result.count == null ? rows.length === limit : offset + rows.length < result.count }
  };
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
  const idempotencyKey = String(args.idempotency_key ?? "").trim().slice(0, 120);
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
    ? args.proposed_payload as Record<string, unknown> : null;
  const allowedActions = ["create_entity", "add_key_person", "add_ecosystem_role", "link_source", "add_entity_fact"];
  if (!taskId || !payload || !allowedActions.includes(actionType)) throw new Error("invalid_proposal");
  if (actionType === "create_entity" && entityId) throw new Error("new_entity_proposal_must_not_include_target_entity_id");
  if (actionType !== "create_entity" && !entityId) throw new Error("target_entity_id_required");

  const [entityResult, taskResult] = await Promise.all([
    actionType === "create_entity"
      ? Promise.resolve({ data: { id: null }, error: null })
      : db.from("entities").select("id").eq("workspace_id", agent.workspace_id).eq("id", entityId)
        .in("visibility", ["public", "internal"]).eq("status", "active").maybeSingle(),
    db.from("agent_runs").select("id,status").eq("workspace_id", agent.workspace_id)
      .eq("id", taskId).eq("agent_id", agent.agent_id).maybeSingle()
  ]);
  if (actionType !== "create_entity" && !ensureNoError(entityResult)) throw new Error("target_entity_not_found_or_not_visible");
  const task = ensureNoError(taskResult) as any;
  if (!task) throw new Error("task_not_found_or_not_owned");
  if (!["running", "succeeded"].includes(task.status)) throw new Error("task_must_be_claimed_before_proposing_changes");

  if (actionType === "create_entity") {
    const entityType = String(payload.entity_type ?? "");
    const displayName = String(payload.display_name ?? "").trim();
    if (!["person", "organization"].includes(entityType) || !displayName) {
      throw new Error("create_entity_requires_entity_type_and_display_name");
    }
  }

  const insertResult = await db.from("agent_actions").insert({
    workspace_id: agent.workspace_id,
    agent_run_id: taskId,
    target_entity_id: actionType === "create_entity" ? null : entityId,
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
  const value = ensureNoError(result) as any;
  if (value && value.error) throw new Error(String(value.error));
  return value;
}

async function executeTool(db: SupabaseClient, agent: AuthenticatedAgent, name: string, args: Record<string, unknown>) {
  const definition = toolDefinitions.find((tool) => tool.name === name);
  if (!definition) throw new Error("tool_not_found");
  const writeScopes = ["tasks.create", "tasks.claim", "tasks.update", "profile.propose", "profile.apply.approved"];
  if (writeScopes.includes(definition.scope) && agent.access_mode !== "intake") {
    throw new Error("agent_access_mode_is_read_only");
  }
  switch (name) {
    case "search_network": return await searchNetwork(db, agent, args);
    case "get_entity_profile": return await getEntityProfile(db, agent, args);
    case "search_entity_facts": return await searchEntityFacts(db, agent, args);
    case "search_interactions": return await searchInteractions(db, agent, args);
    case "search_market_signals": return await searchMarketSignals(db, agent, args);
    case "search_market_opportunities": return await searchMarketOpportunities(db, agent, args);
    case "search_sources": return await searchSources(db, agent, args);
    case "create_research_task": return await createResearchTask(db, agent, args);
    case "claim_next_agent_task": return await claimNextAgentTask(db, agent);
    case "list_agent_tasks": return await listAgentTasks(db, agent, args);
    case "complete_agent_task": return await completeAgentTask(db, agent, args);
    case "propose_entity_update": return await proposeEntityUpdate(db, agent, args);
    case "execute_approved_action": return await executeApprovedAction(db, agent, args);
    default: throw new Error("tool_not_found");
  }
}

Deno.serve(async (req: Request) => {
  if (!originAllowed(req)) return jsonResponse({ error: "origin_not_allowed" }, 403);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: requestHeaders(req) });
  if (req.method !== "POST") return jsonResponse({ error: "method_not_allowed" }, 405);

  const contentType = req.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("application/json")) {
    return jsonResponse({ error: "content_type_must_be_application_json" }, 415);
  }
  const accept = (req.headers.get("accept") ?? "").toLowerCase();
  if (!accept.includes("application/json") || !accept.includes("text/event-stream")) {
    return jsonResponse({ error: "accept_must_include_application_json_and_text_event_stream" }, 406);
  }

  let authenticated: { db: SupabaseClient; agent: AuthenticatedAgent } | null = null;
  try {
    authenticated = await authenticateAgent(req);
  } catch {
    return jsonResponse({ error: "authentication_unavailable" }, 503);
  }
  if (!authenticated) return jsonResponse({ error: "unauthorized" }, 401);

  const { db, agent } = authenticated;
  let body: any;
  try {
    body = await req.json();
  } catch {
    return rpcError(null, -32700, "Invalid JSON", 400);
  }

  if (body?.jsonrpc !== "2.0" || typeof body?.method !== "string") {
    return rpcError(body?.id ?? null, -32600, "Invalid JSON-RPC request.", 400);
  }

  const id = body?.id ?? null;
  const method = String(body?.method ?? "");
  const params = body?.params && typeof body.params === "object" ? body.params : {};
  const meta = params?._meta && typeof params._meta === "object" ? params._meta : {};
  const headerVersion = req.headers.get("mcp-protocol-version") ?? "";
  const headerMethod = req.headers.get("mcp-method") ?? "";
  const bodyName = String(params.name ?? "");
  const headerName = decodeHeaderValue(req.headers.get("mcp-name") ?? "");

  // AppuBot's pinned MCP SDK 1.32.1 uses the standard MCP 2025-11-25 initialization/session
  // flow. Keep the existing 2026-07-28 stateless gateway contract for other clients.
  const appuBotMode = headerVersion === APPUBOT_PROTOCOL_VERSION ||
    (method === "initialize" && String(params.protocolVersion ?? "") === APPUBOT_PROTOCOL_VERSION);
  const responseProtocol = appuBotMode ? APPUBOT_PROTOCOL_VERSION : PROTOCOL_VERSION;
  const responseHeaders = { "MCP-Protocol-Version": responseProtocol };
  const respond = (payload: unknown, status = 200) => jsonResponse(payload, status, responseHeaders);
  const fail = (requestId: unknown, code: number, message: string, status = 200, data?: unknown) =>
    rpcError(requestId, code, message, status, data, responseHeaders);
  const acknowledgeNotification = () => new Response(null, {
    status: 202,
    headers: new Headers({ ...BASE_HEADERS, ...responseHeaders })
  });

  if (appuBotMode) {
    if (method === "initialize") {
      const requested = String(params.protocolVersion ?? "");
      if (requested !== APPUBOT_PROTOCOL_VERSION) {
        return fail(id, -32022, "Unsupported protocol version", 400, {
          supported: [APPUBOT_PROTOCOL_VERSION, PROTOCOL_VERSION],
          requested
        });
      }
      if (!params.clientInfo || !params.capabilities) {
        return fail(id, -32602, "Initialize requires clientInfo and capabilities.", 400);
      }
      return respond({
        jsonrpc: "2.0",
        id,
        result: {
          protocolVersion: APPUBOT_PROTOCOL_VERSION,
          capabilities: { tools: { listChanged: false } },
          serverInfo: { name: "MoneyMap MCP", version: "1.1.0" },
          instructions: "Use source-backed MoneyMap data. Respect visibility and contact permission states. Never present unverified facts as confirmed. Claim a task before executing it. Propose writes and wait for owner/admin approval."
        }
      });
    }

    if (headerVersion !== APPUBOT_PROTOCOL_VERSION) {
      return fail(id, -32020, "MCP-Protocol-Version header is missing or unsupported.", 400);
    }
    if (method.startsWith("notifications/") && id === null) return acknowledgeNotification();
    if (!["ping", "tools/list", "tools/call"].includes(method)) {
      return fail(id, -32601, "Method not found", 404);
    }
  } else {
    const requestedVersion = String(meta["io.modelcontextprotocol/protocolVersion"] ?? "");

    if (!method || !headerMethod || headerMethod !== method) {
      return fail(id, -32020, "Header mismatch: Mcp-Method is missing or does not match the JSON-RPC method.", 400);
    }
    if (!headerVersion || !requestedVersion || headerVersion !== requestedVersion) {
      return fail(id, -32020, "Header mismatch: MCP-Protocol-Version is missing or does not match request metadata.", 400);
    }
    if (requestedVersion !== PROTOCOL_VERSION) {
      return fail(id, -32022, "Unsupported protocol version", 400, {
        supported: [PROTOCOL_VERSION, APPUBOT_PROTOCOL_VERSION],
        requested: requestedVersion
      });
    }
    if (!meta["io.modelcontextprotocol/clientInfo"] || !meta["io.modelcontextprotocol/clientCapabilities"]) {
      return fail(id, -32602, "Request metadata must include clientInfo and clientCapabilities.", 400);
    }
    if (method === "tools/call" && (!headerName || headerName !== bodyName)) {
      return fail(id, -32020, "Header mismatch: Mcp-Name is missing or does not match params.name.", 400);
    }
    if (method.startsWith("notifications/") && id === null) return acknowledgeNotification();

    if (method === "server/discover") {
      return respond({
        jsonrpc: "2.0",
        id,
        result: {
          protocolVersions: [PROTOCOL_VERSION, APPUBOT_PROTOCOL_VERSION],
          capabilities: { tools: { listChanged: false } },
          serverInfo: { name: "MoneyMap MCP", version: "1.1.0" },
          instructions: "Use source-backed MoneyMap data. Respect visibility and contact permission states. Never present unverified facts as confirmed. Claim a task before executing it. Propose writes and wait for owner/admin approval."
        }
      });
    }
  }

  if (method === "ping") return respond({ jsonrpc: "2.0", id, result: {} });

  if (method === "tools/list") {
    const tools = toolDefinitions
      .filter((tool) => agent.allowed_scopes.includes(tool.scope))
      .map(({ scope: _scope, ...tool }) => tool);
    return respond({ jsonrpc: "2.0", id, result: { tools } });
  }

  if (method === "tools/call") {
    const toolName = bodyName;
    const tool = toolDefinitions.find((item) => item.name === toolName);
    if (!tool || !agent.allowed_scopes.includes(tool.scope)) {
      return respond({
        jsonrpc: "2.0", id,
        result: { content: [{ type: "text", text: "این ابزار برای این Agent مجاز نیست." }], isError: true }
      });
    }
    const args = params.arguments && typeof params.arguments === "object" && !Array.isArray(params.arguments)
      ? params.arguments as Record<string, unknown> : {};
    const started = Date.now();
    try {
      const result = await executeTool(db, agent, toolName, args);
      await logToolCall(db, agent, toolName, id, args, "OK", Date.now() - started, toolName + " completed");
      return respond({
        jsonrpc: "2.0", id,
        result: { content: [{ type: "text", text: JSON.stringify(result) }], isError: false }
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "tool_execution_failed";
      await logToolCall(db, agent, toolName, id, args, "ERROR", Date.now() - started, undefined, message);
      return respond({
        jsonrpc: "2.0", id,
        result: { content: [{ type: "text", text: message }], isError: true }
      });
    }
  }

  return fail(id, -32601, "Method not found", 404);
});
