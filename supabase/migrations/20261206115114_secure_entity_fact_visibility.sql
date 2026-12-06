-- Restrict confidential and restricted entity facts by workspace role.
-- Mirrors the visibility model already used by public.sources.

drop policy if exists entity_facts_select_member on public.entity_facts;
drop policy if exists entity_facts_select_scoped on public.entity_facts;
create policy entity_facts_select_scoped
on public.entity_facts
for select
to authenticated
using (
  private.is_workspace_member(workspace_id)
  and (
    visibility in ('public', 'internal')
    or (
      visibility = 'confidential'
      and private.has_workspace_role(workspace_id, array['owner', 'admin', 'reviewer'])
    )
    or (
      visibility = 'restricted'
      and private.has_workspace_role(workspace_id, array['owner', 'admin'])
    )
  )
);

drop policy if exists entity_facts_insert_editor on public.entity_facts;
drop policy if exists entity_facts_insert_scoped on public.entity_facts;
create policy entity_facts_insert_scoped
on public.entity_facts
for insert
to authenticated
with check (
  private.has_workspace_role(workspace_id, array['owner', 'admin', 'editor'])
  and (
    visibility in ('public', 'internal')
    or (
      visibility = 'confidential'
      and private.has_workspace_role(workspace_id, array['owner', 'admin', 'reviewer'])
    )
    or (
      visibility = 'restricted'
      and private.has_workspace_role(workspace_id, array['owner', 'admin'])
    )
  )
);

drop policy if exists entity_facts_update_editor on public.entity_facts;
drop policy if exists entity_facts_update_scoped on public.entity_facts;
create policy entity_facts_update_scoped
on public.entity_facts
for update
to authenticated
using (
  private.has_workspace_role(workspace_id, array['owner', 'admin', 'editor'])
  and (
    visibility in ('public', 'internal')
    or (
      visibility = 'confidential'
      and private.has_workspace_role(workspace_id, array['owner', 'admin', 'reviewer'])
    )
    or (
      visibility = 'restricted'
      and private.has_workspace_role(workspace_id, array['owner', 'admin'])
    )
  )
)
with check (
  private.has_workspace_role(workspace_id, array['owner', 'admin', 'editor'])
  and (
    visibility in ('public', 'internal')
    or (
      visibility = 'confidential'
      and private.has_workspace_role(workspace_id, array['owner', 'admin', 'reviewer'])
    )
    or (
      visibility = 'restricted'
      and private.has_workspace_role(workspace_id, array['owner', 'admin'])
    )
  )
);

comment on policy entity_facts_select_scoped on public.entity_facts is
  'Workspace members see public/internal facts; confidential facts require owner/admin/reviewer; restricted facts require owner/admin.';
