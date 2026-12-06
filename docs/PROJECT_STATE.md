# MoneyMap — Project State / Handoff

Last updated: 2026-12-06

## Source of truth
- Repository: https://github.com/trehsan1-creator/moneymap
- Production panel: https://moneymap-atifarzam.vercel.app
- Backend: Supabase project `money-map-core`
- Workspace slug: `money-map`
- Default locale/timezone: `fa-IR` / `Asia/Tehran`

## Current product scope
MoneyMap is a Persian RTL business-network intelligence workspace for organizations, people, relationships, sectors, sources, locations, market signals and opportunities. It is intended to expose a controlled data and task interface to Muse through Telegram and MCP.

## Confirmed database baseline (2026-12-06)
- 18 entities: 16 organizations and 2 people.
- 15 legacy `partner_profile` facts.
- 30 source records.
- 194 audit log rows.
- 19 active sectors and 36 active classifications.
- 0 market signals and 0 market opportunities at the time of the audit.
- 0 agent registry rows/runs/actions before the current implementation work.
- Integrity checks found no orphan facts, orphan relationships, missing subtype rows, blank display names, duplicate active normalized names or invalid coordinates.

## Work completed in the current implementation sprint
- Normalized the legacy `partner_profile` fields:
  - `key_people` → `entity_key_people` (40 editable person rows).
  - `role_in_ecosystem` → `entity_ecosystem_roles` (15 editable role rows).
  - `citation_numbers` → existing `entity_source_links` (24 source-linked citations).
  - Known country and website values were copied into the existing location/organization profile fields without deleting the original fact.
- Added workspace-scoped RLS to the new profile tables.
- Added agent task payload/result fields, hashed agent credentials, execution logs, idempotency and approval-policy foundations.
- Created a scoped `muse.ai` agent identity. It is intended for read/query, task creation and proposal-only writes; data changes require human approval.
- Added the two missing foreign-key indexes identified by Supabase advisors.

## Important implementation rules
- Never put private network data, API keys, Supabase secrets or Telegram tokens in this public repository.
- Do not let an agent execute arbitrary SQL.
- Keep writes proposal-first. An agent may query and propose; a workspace owner/admin approves before execution.
- Preserve source_id, citation number, verification status and visibility when creating or editing network facts.
- Keep the Telegram bot as a thin transport layer. The bot authenticates the Telegram user and passes trusted sender context; Muse performs reasoning and calls the MoneyMap MCP gateway.
- The existing `partner_profile` fact remains as historical traceability; the UI should render the structured tables instead of the raw JSON blob.

## Known issues / next steps
1. Finish and deploy `moneymap-mcp` Edge Function; test MCP initialize, tools/list, search, task creation and approved-action execution.
2. Finish the profile detail UI and Agent Center UI; test on desktop and mobile.
3. Fix Telegram intake ordering so unauthorized messages and first-login access codes are never persisted as agent events; attach authenticated employee name/role to authorized events.
4. Configure the Muse runtime with the MoneyMap MCP endpoint and its one-time API key. The bot itself should not hold the MCP key.
5. Reconcile historical Supabase migration files: the remote database has older migration records whose SQL files are not all present in this repository. Do not invent historical SQL; export/reconstruct a verified schema snapshot.
6. Enable Supabase leaked-password protection in Auth settings.
7. Re-run Supabase advisors and a full UI smoke test after deployment.

## Continuation instruction
At the start of a new chat, read this file first, then inspect the latest commit, Supabase migrations and Vercel deployment. Continue from the unfinished items above; do not assume the previous chat's last message is the latest project state.
