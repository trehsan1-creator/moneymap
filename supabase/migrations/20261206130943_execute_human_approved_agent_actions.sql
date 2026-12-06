create or replace function public.execute_approved_agent_action(
  p_workspace_id uuid,
  p_agent_id uuid,
  p_action_id uuid
)
returns jsonb
language plpgsql
security invoker
set search_path to ''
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
begin
  select * into v_action
  from public.agent_actions
  where workspace_id = p_workspace_id
    and id = p_action_id
    and approval_status = 'approved'
  for update;

  if not found then
    raise exception 'action_not_approved_or_not_found';
  end if;

  if v_action.agent_run_id is null then
    raise exception 'action_requires_agent_run';
  end if;

  select * into v_run
  from public.agent_runs
  where workspace_id = p_workspace_id
    and id = v_action.agent_run_id
    and agent_id = p_agent_id;

  if not found then
    raise exception 'agent_run_scope_mismatch';
  end if;

  if v_action.target_entity_id is null then
    raise exception 'target_entity_required';
  end if;

  v_payload := coalesce(v_action.proposed_payload, '{}'::jsonb);
  v_source_id := nullif(v_payload->>'source_id','')::uuid;

  case v_action.action_type
    when 'add_key_person' then
      v_person_name := nullif(btrim(v_payload->>'person_name'),'');
      if v_person_name is null then raise exception 'person_name_required'; end if;

      insert into public.entity_key_people (
        workspace_id, entity_id, person_name, role_title, source_id,
        verification_status, visibility, notes, sort_order
      )
      values (
        p_workspace_id, v_action.target_entity_id, v_person_name,
        nullif(btrim(v_payload->>'role_title'),''), v_source_id,
        'unverified', 'internal', nullif(btrim(v_payload->>'notes'),''),
        coalesce((select max(sort_order)+1 from public.entity_key_people
          where workspace_id=p_workspace_id and entity_id=v_action.target_entity_id),0)
      )
      on conflict (workspace_id, entity_id, normalized_name)
      do update set
        role_title = coalesce(excluded.role_title, public.entity_key_people.role_title),
        source_id = coalesce(excluded.source_id, public.entity_key_people.source_id),
        notes = coalesce(excluded.notes, public.entity_key_people.notes),
        updated_at = now()
      returning id into v_record_id;

      v_result := jsonb_build_object('table','entity_key_people','id',v_record_id);

    when 'add_ecosystem_role' then
      v_role_description := nullif(btrim(v_payload->>'role_description'),'');
      if v_role_description is null then raise exception 'role_description_required'; end if;

      select id into v_record_id
      from public.entity_ecosystem_roles
      where workspace_id=p_workspace_id
        and entity_id=v_action.target_entity_id
        and role_description=v_role_description
        and source_id is not distinct from v_source_id
      limit 1;

      if v_record_id is null then
        insert into public.entity_ecosystem_roles (
          workspace_id, entity_id, role_category, role_description, source_id,
          verification_status, visibility, notes, sort_order
        )
        values (
          p_workspace_id, v_action.target_entity_id,
          nullif(btrim(v_payload->>'role_category'),''), v_role_description, v_source_id,
          'unverified', 'internal', nullif(btrim(v_payload->>'notes'),''),
          coalesce((select max(sort_order)+1 from public.entity_ecosystem_roles
            where workspace_id=p_workspace_id and entity_id=v_action.target_entity_id),0)
        )
        returning id into v_record_id;
      end if;

      v_result := jsonb_build_object('table','entity_ecosystem_roles','id',v_record_id);

    when 'link_source' then
      if v_source_id is null then raise exception 'source_id_required'; end if;
      v_citation_number := nullif(v_payload->>'citation_number','')::integer;
      if v_citation_number is null or v_citation_number < 1 then raise exception 'valid_citation_number_required'; end if;

      insert into public.entity_source_links (
        workspace_id, entity_id, source_id, citation_number, context
      )
      values (
        p_workspace_id, v_action.target_entity_id, v_source_id,
        v_citation_number, coalesce(nullif(v_payload->>'context',''),'agent_proposal')
      )
      on conflict (workspace_id, entity_id, source_id, citation_number)
      do update set context=excluded.context
      returning id into v_record_id;

      v_result := jsonb_build_object('table','entity_source_links','id',v_record_id,'citation_number',v_citation_number);

    when 'add_entity_fact' then
      v_fact_key := nullif(btrim(v_payload->>'fact_key'),'');
      if v_fact_key is null or v_payload->'value_json' is null then
        raise exception 'fact_key_and_value_json_required';
      end if;

      select id into v_record_id
      from public.entity_facts
      where workspace_id=p_workspace_id
        and entity_id=v_action.target_entity_id
        and fact_key=v_fact_key
        and source_id is not distinct from v_source_id
        and value_json=v_payload->'value_json'
      limit 1;

      if v_record_id is null then
        insert into public.entity_facts (
          workspace_id, entity_id, fact_key, value_json, source_id,
          verification_status, visibility, notes
        )
        values (
          p_workspace_id, v_action.target_entity_id, v_fact_key, v_payload->'value_json',
          v_source_id, 'unverified', 'internal', nullif(btrim(v_payload->>'notes'),'')
        )
        returning id into v_record_id;
      end if;

      v_result := jsonb_build_object('table','entity_facts','id',v_record_id);

    else
      raise exception 'unsupported_agent_action_type';
  end case;

  update public.agent_actions
  set approval_status='executed',
      executed_at=now(),
      result_json=v_result
  where workspace_id=p_workspace_id and id=p_action_id;

  return v_result;
exception when others then
  update public.agent_actions
  set approval_status='failed',
      executed_at=now(),
      result_json=jsonb_build_object('error',sqlerrm)
  where workspace_id=p_workspace_id
    and id=p_action_id
    and approval_status='approved';
  raise;
end;
$function$;

revoke all on function public.execute_approved_agent_action(uuid,uuid,uuid) from public, anon, authenticated;
grant execute on function public.execute_approved_agent_action(uuid,uuid,uuid) to service_role;

comment on function public.execute_approved_agent_action(uuid,uuid,uuid) is
  'Executes only a previously human-approved, workspace-scoped agent action. Service-role only.';
