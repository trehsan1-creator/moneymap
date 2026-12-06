-- MoneyMap structured profile fields and agent gateway foundation.
-- Legacy partner_profile facts are retained as immutable audit evidence.

create table if not exists public.entity_key_people (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  entity_id uuid not null,
  person_entity_id uuid,
  person_name text not null check (length(btrim(person_name)) > 0),
  normalized_name text generated always as (lower(regexp_replace(btrim(person_name), '\\s+', ' ', 'g'))) stored,
  role_title text,
  source_id uuid,
  verification_status text not null default 'unverified'
    check (verification_status in ('unverified','partially_verified','verified','disputed','rejected','archived')),
  confidence numeric check (confidence is null or (confidence >= 0 and confidence <= 1)),
  visibility text not null default 'internal'
    check (visibility in ('public','internal','confidential','restricted')),
  notes text,
  sort_order integer not null default 0,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint entity_key_people_workspace_fk foreign key (workspace_id)
    references public.workspaces(id) on delete cascade,
  constraint entity_key_people_entity_fk foreign key (workspace_id, entity_id)
    references public.entities(workspace_id, id) on delete cascade,
  constraint entity_key_people_person_fk foreign key (workspace_id, person_entity_id)
    references public.entities(workspace_id, id) on delete set null (person_entity_id),
  constraint entity_key_people_source_fk foreign key (workspace_id, source_id)
    references public.sources(workspace_id, id) on delete set null (source_id),
  constraint entity_key_people_unique unique (workspace_id, entity_id, normalized_name)
);

create table if not exists public.entity_ecosystem_roles (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  entity_id uuid not null,
  role_category text,
  role_description text not null check (length(btrim(role_description)) > 0),
  source_id uuid,
  verification_status text not null default 'unverified'
    check (verification_status in ('unverified','partially_verified','verified','disputed','rejected','archived')),
  confidence numeric check (confidence is null or (confidence >= 0 and confidence <= 1)),
  visibility text not null default 'internal'
    check (visibility in ('public','internal','confidential','restricted')),
  valid_from date,
  valid_to date,
  notes text,
  sort_order integer not null default 0,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint entity_ecosystem_roles_workspace_fk foreign key (workspace_id)
    references public.workspaces(id) on delete cascade,
  constraint entity_ecosystem_roles_entity_fk foreign key (workspace_id, entity_id)
    references public.entities(workspace_id, id) on delete cascade,
  constraint entity_ecosystem_roles_source_fk foreign key (workspace_id, source_id)
    references public.sources(workspace_id, id) on delete set null (source_id),
  constraint entity_ecosystem_roles_dates_check check (valid_to is null or valid_from is null or valid_to >= valid_from)
);

create index if not exists entity_key_people_workspace_entity_sort_idx
  on public.entity_key_people(workspace_id, entity_id, sort_order);
create index if not exists entity_key_people_workspace_person_idx
  on public.entity_key_people(workspace_id, person_entity_id);
create index if not exists entity_ecosystem_roles_workspace_entity_sort_idx
  on public.entity_ecosystem_roles(workspace_id, entity_id, sort_order);
create index if not exists entity_ecosystem_roles_workspace_source_idx
  on public.entity_ecosystem_roles(workspace_id, source_id);

alter table public.entity_key_people enable row level security;
alter table public.entity_ecosystem_roles enable row level security;

drop policy if exists entity_key_people_select_scoped on public.entity_key_people;
create policy entity_key_people_select_scoped on public.entity_key_people
for select to authenticated
using (
  private.is_workspace_member(workspace_id)
  and (
    visibility in ('public','internal')
    or (visibility = 'confidential' and private.has_workspace_role(workspace_id, array['owner','admin','reviewer']))
    or (visibility = 'restricted' and private.has_workspace_role(workspace_id, array['owner','admin']))
  )
);

drop policy if exists entity_key_people_insert_scoped on public.entity_key_people;
create policy entity_key_people_insert_scoped on public.entity_key_people
for insert to authenticated
with check (
  private.has_workspace_role(workspace_id, array['owner','admin','editor'])
  and (
    visibility in ('public','internal')
    or (visibility = 'confidential' and private.has_workspace_role(workspace_id, array['owner','admin','reviewer']))
    or (visibility = 'restricted' and private.has_workspace_role(workspace_id, array['owner','admin']))
  )
);

drop policy if exists entity_key_people_update_scoped on public.entity_key_people;
create policy entity_key_people_update_scoped on public.entity_key_people
for update to authenticated
using (
  private.has_workspace_role(workspace_id, array['owner','admin','editor'])
  and (
    visibility in ('public','internal')
    or (visibility = 'confidential' and private.has_workspace_role(workspace_id, array['owner','admin','reviewer']))
    or (visibility = 'restricted' and private.has_workspace_role(workspace_id, array['owner','admin']))
  )
)
with check (
  private.has_workspace_role(workspace_id, array['owner','admin','editor'])
  and (
    visibility in ('public','internal')
    or (visibility = 'confidential' and private.has_workspace_role(workspace_id, array['owner','admin','reviewer']))
    or (visibility = 'restricted' and private.has_workspace_role(workspace_id, array['owner','admin']))
  )
);

drop policy if exists entity_key_people_delete_admin on public.entity_key_people;
create policy entity_key_people_delete_admin on public.entity_key_people
for delete to authenticated
using (private.has_workspace_role(workspace_id, array['owner','admin']));

drop policy if exists entity_ecosystem_roles_select_scoped on public.entity_ecosystem_roles;
create policy entity_ecosystem_roles_select_scoped on public.entity_ecosystem_roles
for select to authenticated
using (
  private.is_workspace_member(workspace_id)
  and (
    visibility in ('public','internal')
    or (visibility = 'confidential' and private.has_workspace_role(workspace_id, array['owner','admin','reviewer']))
    or (visibility = 'restricted' and private.has_workspace_role(workspace_id, array['owner','admin']))
  )
);

drop policy if exists entity_ecosystem_roles_insert_scoped on public.entity_ecosystem_roles;
create policy entity_ecosystem_roles_insert_scoped on public.entity_ecosystem_roles
for insert to authenticated
with check (
  private.has_workspace_role(workspace_id, array['owner','admin','editor'])
  and (
    visibility in ('public','internal')
    or (visibility = 'confidential' and private.has_workspace_role(workspace_id, array['owner','admin','reviewer']))
    or (visibility = 'restricted' and private.has_workspace_role(workspace_id, array['owner','admin']))
  )
);

drop policy if exists entity_ecosystem_roles_update_scoped on public.entity_ecosystem_roles;
create policy entity_ecosystem_roles_update_scoped on public.entity_ecosystem_roles
for update to authenticated
using (
  private.has_workspace_role(workspace_id, array['owner','admin','editor'])
  and (
    visibility in ('public','internal')
    or (visibility = 'confidential' and private.has_workspace_role(workspace_id, array['owner','admin','reviewer']))
    or (visibility = 'restricted' and private.has_workspace_role(workspace_id, array['owner','admin']))
  )
)
with check (
  private.has_workspace_role(workspace_id, array['owner','admin','editor'])
  and (
    visibility in ('public','internal')
    or (visibility = 'confidential' and private.has_workspace_role(workspace_id, array['owner','admin','reviewer']))
    or (visibility = 'restricted' and private.has_workspace_role(workspace_id, array['owner','admin']))
  )
);

drop policy if exists entity_ecosystem_roles_delete_admin on public.entity_ecosystem_roles;
create policy entity_ecosystem_roles_delete_admin on public.entity_ecosystem_roles
for delete to authenticated
using (private.has_workspace_role(workspace_id, array['owner','admin']));

grant select, insert, update, delete on public.entity_key_people to authenticated, service_role;
grant select, insert, update, delete on public.entity_ecosystem_roles to authenticated, service_role;

-- Citations are normalized through the existing entity_source_links table.
-- The old JSON fact is retained for traceability.
insert into public.entity_source_links (workspace_id, entity_id, source_id, citation_number, context)
select f.workspace_id, f.entity_id, f.source_id, (citation.value)::integer, 'partner_profile'
from public.entity_facts f
cross join lateral jsonb_array_elements_text(coalesce(f.value_json->'citation_numbers', '[]'::jsonb)) as citation(value)
where f.fact_key = 'partner_profile'
  and f.source_id is not null
  and jsonb_typeof(f.value_json->'citation_numbers') = 'array'
on conflict (workspace_id, entity_id, source_id, citation_number) do nothing;

-- Split key people into individually editable rows. Parenthetical role titles are preserved.
insert into public.entity_key_people (
  workspace_id, entity_id, person_name, role_title, source_id,
  verification_status, confidence, visibility, sort_order, created_at
)
select
  f.workspace_id,
  f.entity_id,
  btrim(regexp_replace(person.item, '\\s*\\([^)]*\\)\\s*$', '')),
  nullif(btrim(substring(person.item from '\\(([^()]*)\\)\\s*$')), ''),
  f.source_id,
  f.verification_status,
  f.confidence,
  f.visibility,
  (person.ordinality - 1)::integer,
  f.created_at
from public.entity_facts f
cross join lateral regexp_split_to_table(coalesce(f.value_json->>'key_people',''), E'[,،]') with ordinality as person(item, ordinality)
where f.fact_key = 'partner_profile'
  and nullif(btrim(person.item), '') is not null
on conflict (workspace_id, entity_id, normalized_name) do nothing;

-- Convert ecosystem role summaries into separate source-backed records.
insert into public.entity_ecosystem_roles (
  workspace_id, entity_id, role_description, source_id,
  verification_status, confidence, visibility, sort_order, created_at
)
select
  f.workspace_id,
  f.entity_id,
  btrim(f.value_json->>'role_in_ecosystem'),
  f.source_id,
  f.verification_status,
  f.confidence,
  f.visibility,
  0,
  f.created_at
from public.entity_facts f
where f.fact_key = 'partner_profile'
  and nullif(btrim(f.value_json->>'role_in_ecosystem'), '') is not null
on conflict do nothing;

-- Move known country and website values into the existing base-profile fields.
update public.organizations o
set website = nullif(btrim(f.value_json->>'website'), '')
from public.entity_facts f
where f.workspace_id = o.workspace_id
  and f.entity_id = o.entity_id
  and f.fact_key = 'partner_profile'
  and o.website is null
  and btrim(coalesce(f.value_json->>'website','')) ~* '^https?://';

with profile_countries as (
  select
    f.workspace_id,
    f.entity_id,
    f.source_id,
    f.value_json->>'country' as country
  from public.entity_facts f
  where f.fact_key = 'partner_profile'
),
country_rows as (
  select workspace_id, entity_id, source_id, 'IR'::char(2) as country_code,
         case when country = 'ایران / افغانستان' then 'service_area' else 'other' end as location_type
  from profile_countries
  where country in ('ایران','ایران / افغانستان')
  union all
  select workspace_id, entity_id, source_id, 'AF'::char(2) as country_code,
         case when country = 'ایران / افغانستان' then 'service_area' else 'other' end as location_type
  from profile_countries
  where country in ('افغانستان','ایران / افغانستان')
)
insert into public.entity_locations (
  workspace_id, entity_id, country_code, precision, location_type, visibility, source_id
)
select c.workspace_id, c.entity_id, c.country_code, 'country', c.location_type, 'internal', c.source_id
from country_rows c
where not exists (
  select 1 from public.entity_locations l
  where l.workspace_id = c.workspace_id
    and l.entity_id = c.entity_id
    and l.country_code = c.country_code
    and l.precision = 'country'
);

-- Agent task payloads and auditability.
alter table public.agent_runs
  add column if not exists task_payload jsonb not null default '{}'::jsonb,
  add column if not exists result_json jsonb,
  add column if not exists idempotency_key text,
  add column if not exists requested_channel text not null default 'panel',
  add column if not exists requested_by_agent text,
  add column if not exists requester_external_id text,
  add column if not exists requester_label text;

alter table public.agent_actions
  add column if not exists rejection_reason text;

alter table public.agent_runs
  drop constraint if exists agent_runs_requested_channel_check;
alter table public.agent_runs
  add constraint agent_runs_requested_channel_check
  check (requested_channel in ('panel','telegram','mcp','system'));

create unique index if not exists agent_runs_workspace_idempotency_idx
  on public.agent_runs(workspace_id, idempotency_key)
  where idempotency_key is not null;

create table if not exists public.agent_credentials (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  agent_id uuid not null,
  token_hash text not null unique,
  token_prefix text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz,
  last_used_at timestamptz,
  revoked_at timestamptz,
  constraint agent_credentials_workspace_fk foreign key (workspace_id)
    references public.workspaces(id) on delete cascade,
  constraint agent_credentials_agent_fk foreign key (workspace_id, agent_id)
    references public.agent_registry(workspace_id, id) on delete cascade
);

alter table public.agent_credentials enable row level security;
revoke all on public.agent_credentials from anon, authenticated;
grant select, insert, update, delete on public.agent_credentials to service_role;

create table if not exists public.agent_execution_logs (
  id bigint generated by default as identity primary key,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  agent_id uuid,
  agent_name text not null,
  tool_name text not null,
  request_id text,
  argument_keys text[] not null default array[]::text[],
  status text not null check (status in ('OK','ERROR')),
  latency_ms integer not null default 0 check (latency_ms >= 0),
  result_summary text,
  error_message text,
  created_at timestamptz not null default now(),
  constraint agent_execution_logs_agent_fk foreign key (workspace_id, agent_id)
    references public.agent_registry(workspace_id, id) on delete set null (agent_id)
);

create index if not exists agent_execution_logs_workspace_created_idx
  on public.agent_execution_logs(workspace_id, created_at desc);
create index if not exists agent_execution_logs_agent_created_idx
  on public.agent_execution_logs(workspace_id, agent_id, created_at desc);

alter table public.agent_execution_logs enable row level security;
grant select on public.agent_execution_logs to authenticated, service_role;
grant insert on public.agent_execution_logs to service_role;

-- A user can see their own tasks; workspace admins/reviewers can see the full queue.
drop policy if exists agent_runs_select_admin on public.agent_runs;
drop policy if exists agent_runs_select_scoped on public.agent_runs;
create policy agent_runs_select_scoped on public.agent_runs
for select to authenticated
using (
  private.is_workspace_member(workspace_id)
  and (
    private.has_workspace_role(workspace_id, array['owner','admin','reviewer'])
    or initiated_by = (select auth.uid())
  )
);

drop policy if exists agent_runs_insert_member on public.agent_runs;
create policy agent_runs_insert_member on public.agent_runs
for insert to authenticated
with check (
  private.has_workspace_role(workspace_id, array['owner','admin','editor'])
);

-- Only an owner/admin can approve or reject a proposed agent action.
drop policy if exists agent_actions_update_admin on public.agent_actions;
create policy agent_actions_update_admin on public.agent_actions
for update to authenticated
using (private.has_workspace_role(workspace_id, array['owner','admin']))
with check (private.has_workspace_role(workspace_id, array['owner','admin']));

drop policy if exists agent_execution_logs_select_admin on public.agent_execution_logs;
create policy agent_execution_logs_select_admin on public.agent_execution_logs
for select to authenticated
using (private.has_workspace_role(workspace_id, array['owner','admin','reviewer']));

grant select, insert on public.agent_runs to authenticated, service_role;
grant select, update on public.agent_actions to authenticated, service_role;
grant select on public.agent_registry to authenticated, service_role;

-- Resolve the two current foreign-key index advisories.
create index if not exists market_opportunities_created_by_idx
  on public.market_opportunities(created_by);
create index if not exists market_opportunities_workspace_source_idx
  on public.market_opportunities(workspace_id, source_id);

comment on table public.entity_key_people is
  'Individually editable key people linked to a person or organization profile, with source and verification metadata.';
comment on table public.entity_ecosystem_roles is
  'Structured, source-backed descriptions of an entity role within a commercial ecosystem.';
comment on table public.agent_credentials is
  'Hashed service credentials for workspace-scoped agents. No plaintext API keys are stored.';
comment on table public.agent_execution_logs is
  'Workspace-scoped audit trail for MCP tool calls; argument values are intentionally not stored.';
