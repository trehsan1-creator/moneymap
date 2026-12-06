-- Better foreign-key coverage for the newly added profile and agent tables.
create index if not exists agent_credentials_workspace_id_idx on public.agent_credentials(workspace_id);
create index if not exists agent_credentials_agent_id_idx on public.agent_credentials(agent_id);
create index if not exists agent_credentials_workspace_agent_idx on public.agent_credentials(workspace_id,agent_id);
create index if not exists entity_key_people_created_by_idx on public.entity_key_people(created_by);
create index if not exists entity_key_people_workspace_source_idx on public.entity_key_people(workspace_id,source_id);
create index if not exists entity_ecosystem_roles_created_by_idx on public.entity_ecosystem_roles(created_by);

drop policy if exists agent_credentials_deny_client_access on public.agent_credentials;
create policy agent_credentials_deny_client_access on public.agent_credentials
for all to anon, authenticated using (false) with check (false);

create or replace function public.claim_next_agent_task(p_workspace_id uuid,p_agent_id uuid)
returns jsonb language plpgsql security invoker set search_path to ''
as $function$
declare v_task public.agent_runs%rowtype;
begin
  select * into v_task from public.agent_runs
  where workspace_id=p_workspace_id and agent_id=p_agent_id and status='queued'
  order by created_at asc limit 1 for update skip locked;
  if not found then return null; end if;
  update public.agent_runs set status='running',started_at=coalesce(started_at,now())
  where workspace_id=p_workspace_id and id=v_task.id returning * into v_task;
  return jsonb_build_object(
    'id',v_task.id,'workspace_id',v_task.workspace_id,'agent_id',v_task.agent_id,
    'task_type',v_task.task_type,'status',v_task.status,'input_summary',v_task.input_summary,
    'task_payload',v_task.task_payload,'requested_channel',v_task.requested_channel,
    'requester_external_id',v_task.requester_external_id,'requester_label',v_task.requester_label,
    'initiated_by',v_task.initiated_by,'created_at',v_task.created_at,'started_at',v_task.started_at
  );
end;
$function$;
revoke all on function public.claim_next_agent_task(uuid,uuid) from public,anon,authenticated;
grant execute on function public.claim_next_agent_task(uuid,uuid) to service_role;

create or replace function public.search_agent_entity_facts(
  p_workspace_id uuid,p_query text default null,p_fact_key text default null,
  p_entity_id uuid default null,p_limit integer default 30,p_offset integer default 0
)
returns table (
  fact_id uuid,target_entity_id uuid,entity_name text,fact_key text,value_json jsonb,
  source_id uuid,verification_status text,visibility text,confidence numeric,notes text,observed_at timestamptz
)
language sql stable security invoker set search_path to ''
as $function$
  select f.id,f.entity_id,e.display_name,f.fact_key,f.value_json,f.source_id,
    f.verification_status,f.visibility,f.confidence,f.notes,f.observed_at
  from public.entity_facts f
  join public.entities e on e.workspace_id=f.workspace_id and e.id=f.entity_id
  where f.workspace_id=p_workspace_id
    and e.visibility in ('public','internal')
    and f.visibility in ('public','internal')
    and (p_entity_id is null or f.entity_id=p_entity_id)
    and (nullif(btrim(p_fact_key),'') is null or f.fact_key=p_fact_key)
    and (
      nullif(btrim(p_query),'') is null
      or f.fact_key ilike '%'||p_query||'%'
      or coalesce(f.value_json::text,'') ilike '%'||p_query||'%'
      or coalesce(f.notes,'') ilike '%'||p_query||'%'
    )
  order by f.observed_at desc
  limit greatest(1,least(coalesce(p_limit,30),100))
  offset greatest(coalesce(p_offset,0),0);
$function$;
revoke all on function public.search_agent_entity_facts(uuid,text,text,uuid,integer,integer) from public,anon,authenticated;
grant execute on function public.search_agent_entity_facts(uuid,text,text,uuid,integer,integer) to service_role;

-- The initial executor implementation below is replaced by the validation
-- hardening migration that follows this one.
create or replace function public.execute_approved_agent_action(
  p_workspace_id uuid,p_agent_id uuid,p_action_id uuid
)
returns jsonb language plpgsql security invoker set search_path to ''
as $function$
declare
  v_action public.agent_actions%rowtype;
  v_run public.agent_runs%rowtype;
  v_payload jsonb;
  v_result jsonb;
  v_record_id uuid;
  v_source_id uuid;
  v_citation_number integer;
  v_fact_key text;
  v_person_name text;
  v_role_description text;
  v_entity_type text;
  v_display_name text;
  v_normalized_name text;
  v_organization_type text;
  v_first_name text;
  v_last_name text;
begin
  select * into v_action from public.agent_actions
  where workspace_id=p_workspace_id and id=p_action_id and approval_status='approved' for update;
  if not found then raise exception 'action_not_approved_or_not_found'; end if;
  if v_action.agent_run_id is null then raise exception 'action_requires_agent_run'; end if;
  select * into v_run from public.agent_runs
  where workspace_id=p_workspace_id and id=v_action.agent_run_id and agent_id=p_agent_id;
  if not found then raise exception 'agent_run_scope_mismatch'; end if;
  v_payload:=coalesce(v_action.proposed_payload,'{}'::jsonb);
  v_source_id:=nullif(v_payload->>'source_id','')::uuid;

  case v_action.action_type
    when 'create_entity' then
      if v_action.target_entity_id is not null then raise exception 'new_entity_action_must_not_have_target_entity'; end if;
      v_entity_type:=nullif(btrim(v_payload->>'entity_type'),'');
      v_display_name:=nullif(btrim(v_payload->>'display_name'),'');
      if v_entity_type not in ('person','organization') then raise exception 'entity_type_must_be_person_or_organization'; end if;
      if v_display_name is null then raise exception 'display_name_required'; end if;
      v_normalized_name:=lower(regexp_replace(v_display_name,'\s+',' ','g'));
      if exists(select 1 from public.entities e where e.workspace_id=p_workspace_id and e.status='active' and e.normalized_name=v_normalized_name) then
        raise exception 'entity_name_already_exists';
      end if;
      insert into public.entities(workspace_id,entity_type,display_name,normalized_name,status,visibility,created_by,updated_by)
      values(p_workspace_id,v_entity_type,v_display_name,v_normalized_name,'active','internal',v_run.initiated_by,v_run.initiated_by)
      returning id into v_record_id;
      if v_entity_type='organization' then
        v_organization_type:=coalesce(nullif(btrim(v_payload->>'organization_type'),''),'company');
        if v_organization_type not in ('chamber','company','association','government','manufacturer','importer','exporter','distributor','logistics_provider','service_provider','other') then
          raise exception 'invalid_organization_type';
        end if;
        insert into public.organizations(workspace_id,entity_id,legal_name,trading_name,organization_type,website,description)
        values(p_workspace_id,v_record_id,coalesce(nullif(btrim(v_payload->>'legal_name'),''),v_display_name),
          nullif(btrim(v_payload->>'trading_name'),''),v_organization_type,
          nullif(btrim(v_payload->>'website'),''),nullif(btrim(v_payload->>'description'),''));
      else
        v_first_name:=nullif(btrim(v_payload->>'first_name'),'');
        v_last_name:=nullif(btrim(v_payload->>'last_name'),'');
        if v_first_name is null and v_last_name is null then raise exception 'person_first_or_last_name_required'; end if;
        insert into public.people(workspace_id,entity_id,first_name,last_name,professional_title,business_bio)
        values(p_workspace_id,v_record_id,v_first_name,v_last_name,
          nullif(btrim(v_payload->>'professional_title'),''),nullif(btrim(v_payload->>'business_bio'),''));
      end if;
      v_citation_number:=nullif(v_payload->>'citation_number','')::integer;
      if v_source_id is not null and v_citation_number is not null then
        if v_citation_number<1 then raise exception 'valid_citation_number_required'; end if;
        insert into public.entity_source_links(workspace_id,entity_id,source_id,citation_number,context)
        values(p_workspace_id,v_record_id,v_source_id,v_citation_number,coalesce(nullif(v_payload->>'context',''),'agent_created_entity'));
      end if;
      v_result:=jsonb_build_object('table','entities','id',v_record_id,'entity_type',v_entity_type,'display_name',v_display_name);

    when 'add_key_person' then
      if v_action.target_entity_id is null then raise exception 'target_entity_required'; end if;
      v_person_name:=nullif(btrim(v_payload->>'person_name'),'');
      if v_person_name is null then raise exception 'person_name_required'; end if;
      insert into public.entity_key_people(workspace_id,entity_id,person_name,role_title,source_id,verification_status,visibility,notes,sort_order)
      values(p_workspace_id,v_action.target_entity_id,v_person_name,nullif(btrim(v_payload->>'role_title'),''),v_source_id,
        'unverified','internal',nullif(btrim(v_payload->>'notes'),''),
        coalesce((select max(sort_order)+1 from public.entity_key_people where workspace_id=p_workspace_id and entity_id=v_action.target_entity_id),0))
      on conflict(workspace_id,entity_id,normalized_name) do update set
        role_title=coalesce(excluded.role_title,public.entity_key_people.role_title),
        source_id=coalesce(excluded.source_id,public.entity_key_people.source_id),
        notes=coalesce(excluded.notes,public.entity_key_people.notes),updated_at=now()
      returning id into v_record_id;
      v_result:=jsonb_build_object('table','entity_key_people','id',v_record_id);

    when 'add_ecosystem_role' then
      if v_action.target_entity_id is null then raise exception 'target_entity_required'; end if;
      v_role_description:=nullif(btrim(v_payload->>'role_description'),'');
      if v_role_description is null then raise exception 'role_description_required'; end if;
      select id into v_record_id from public.entity_ecosystem_roles
      where workspace_id=p_workspace_id and entity_id=v_action.target_entity_id
        and role_description=v_role_description and source_id is not distinct from v_source_id limit 1;
      if v_record_id is null then
        insert into public.entity_ecosystem_roles(workspace_id,entity_id,role_category,role_description,source_id,verification_status,visibility,notes,sort_order)
        values(p_workspace_id,v_action.target_entity_id,nullif(btrim(v_payload->>'role_category'),''),v_role_description,v_source_id,
          'unverified','internal',nullif(btrim(v_payload->>'notes'),''),
          coalesce((select max(sort_order)+1 from public.entity_ecosystem_roles where workspace_id=p_workspace_id and entity_id=v_action.target_entity_id),0))
        returning id into v_record_id;
      end if;
      v_result:=jsonb_build_object('table','entity_ecosystem_roles','id',v_record_id);

    when 'link_source' then
      if v_action.target_entity_id is null then raise exception 'target_entity_required'; end if;
      if v_source_id is null then raise exception 'source_id_required'; end if;
      v_citation_number:=nullif(v_payload->>'citation_number','')::integer;
      if v_citation_number is null or v_citation_number<1 then raise exception 'valid_citation_number_required'; end if;
      insert into public.entity_source_links(workspace_id,entity_id,source_id,citation_number,context)
      values(p_workspace_id,v_action.target_entity_id,v_source_id,v_citation_number,coalesce(nullif(v_payload->>'context',''),'agent_proposal'))
      on conflict(workspace_id,entity_id,source_id,citation_number) do update set context=excluded.context
      returning id into v_record_id;
      v_result:=jsonb_build_object('table','entity_source_links','id',v_record_id,'citation_number',v_citation_number);

    when 'add_entity_fact' then
      if v_action.target_entity_id is null then raise exception 'target_entity_required'; end if;
      v_fact_key:=nullif(btrim(v_payload->>'fact_key'),'');
      if v_fact_key is null or v_payload->'value_json' is null then raise exception 'fact_key_and_value_json_required'; end if;
      select id into v_record_id from public.entity_facts
      where workspace_id=p_workspace_id and entity_id=v_action.target_entity_id and fact_key=v_fact_key
        and source_id is not distinct from v_source_id and value_json=v_payload->'value_json' limit 1;
      if v_record_id is null then
        insert into public.entity_facts(workspace_id,entity_id,fact_key,value_json,source_id,verification_status,visibility,notes)
        values(p_workspace_id,v_action.target_entity_id,v_fact_key,v_payload->'value_json',v_source_id,'unverified','internal',nullif(btrim(v_payload->>'notes'),''))
        returning id into v_record_id;
      end if;
      v_result:=jsonb_build_object('table','entity_facts','id',v_record_id);
    else raise exception 'unsupported_agent_action_type';
  end case;

  update public.agent_actions set approval_status='executed',executed_at=now(),result_json=v_result
  where workspace_id=p_workspace_id and id=p_action_id;
  return v_result;
exception when others then
  update public.agent_actions set approval_status='failed',executed_at=now(),result_json=jsonb_build_object('error',sqlerrm)
  where workspace_id=p_workspace_id and id=p_action_id and approval_status='approved';
  raise;
end;
$function$;
revoke all on function public.execute_approved_agent_action(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.execute_approved_agent_action(uuid,uuid,uuid) to service_role;
comment on function public.execute_approved_agent_action(uuid,uuid,uuid) is
  'Executes only a previously human-approved, workspace-scoped agent action. Service-role only.';
