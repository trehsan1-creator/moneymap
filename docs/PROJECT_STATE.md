# MoneyMap — Project State / Handoff

Last updated: 2026-12-06 13:45 UTC

## Source of truth
- Repository: https://github.com/trehsan1-creator/moneymap
- Production panel: https://moneymap-atifarzam.vercel.app
- Backend: Supabase project `money-map-core` (`vybnumkdodmxzyeugbuz`)
- Workspace slug: `money-map`
- Default locale/timezone: `fa-IR` / `Asia/Tehran`
- Active implementation branch: `feat/structured-profile-agent-mvp`
- Do not assume the feature branch has been merged or the production panel has been updated.

## Product scope
MoneyMap is a Persian RTL business-network intelligence workspace for organizations, people, relationships, sectors, sources, locations, market signals and opportunities. It is being extended into a controlled SaaS + Agentic workspace with a shared database interface for the panel, Muse and authorized Telegram employees.

## Verified database baseline
- 18 entities: 16 organizations and 2 people.
- 15 legacy `partner_profile` facts retained for traceability.
- 30 source records.
- 194 audit log rows.
- 19 active sectors and 36 active classifications.
- 0 market signals and 0 market opportunities at the baseline audit.
- Structured profile migration produced 40 key-person rows, 15 ecosystem-role rows and 24 source-linked citation rows.
- No duplicate key-person rows or orphan key-person/role rows were found.
- QA test data was created and deleted inside the test transaction; no QA entity, run or action remains.
- One active hashed credential record exists for `muse.ai`; plaintext credentials are never stored in the database.

## Database migrations applied
- `20261206130658_add_structured_profiles_and_agent_mvp`
- `20261206130943_execute_human_approved_agent_actions`
- `20261206132623_agent_queue_claim_full_search_and_entity_create`
- `20261206133150_validate_agent_create_entity_payloads`

The repository contains matching migration files for these changes. Older historical migration records are not all represented in this repository yet; do not invent missing SQL. Reconcile from a verified schema snapshot before attempting a full clean-room migration.

## Structured entity profiles
- `key_people` → `entity_key_people`: one independently editable person record per row, with title, source, verification status, confidence and visibility.
- `role_in_ecosystem` → `entity_ecosystem_roles`: one independently editable role record per row, with category, source, verification status, confidence and validity dates.
- `citation_numbers` → existing `entity_source_links`: citation numbers linked to actual source records.
- Known country and website values were copied to existing profile/location fields where the values were valid. The legacy JSON fact remains unchanged as historical evidence.
- Entity detail UI now renders structured people, roles and citations. Editors can add/update and change verification status; only owners/admins see delete controls. Verified records require a linked source.

## Agentic MVP
- Active agent identity: `muse.ai`, workspace-scoped, `access_mode=intake`.
- MCP Edge Function: `moneymap-mcp`, status ACTIVE, deployed version 4.
- Endpoint: `https://vybnumkdodmxzyeugbuz.supabase.co/functions/v1/moneymap-mcp`
- Protocol: stateless Streamable HTTP, revision `2026-07-28`.
- Authentication: dedicated bearer API key; only SHA-256 token hashes are stored in `agent_credentials`.
- Tools:
  - Reads: `search_network`, `get_entity_profile`, `search_entity_facts`, `search_interactions`, `search_market_signals`, `search_market_opportunities`, `search_sources`.
  - Queue: `create_research_task`, `claim_next_agent_task`, `list_agent_tasks`, `complete_agent_task`.
  - Proposals: `propose_entity_update`, `execute_approved_action`.
- Approved proposal types: `create_entity`, `add_key_person`, `add_ecosystem_role`, `link_source`, `add_entity_fact`.
- Task claiming is atomic using row locking and `SKIP LOCKED`.
- No arbitrary SQL tool exists. All reads are workspace-scoped; confidential/restricted entity data and sources are excluded from the MCP read path. Contact records carry permission state and must not be used for outreach unless consent/public-business-contact is recorded.
- All writes are proposal-first. Only owner/admin approval allows execution.

## UI and CI
- Added `/agents` Agent Center route and navigation entry.
- Added Agent Center task creation, task history, pending proposal review and execution log display.
- Added responsive structured profile editors and permission-aware delete controls.
- MoneyMap GitHub quality gate passed: TypeScript check and production build both succeeded on commit `32ee8661ee1137232c224ab7f72f85f309b2af32`.
- The latest Edge Function deployment is version 4. Re-run the quality gate after any later UI/source commit.
- The existing Vercel production project is not connected to this Git repository; the feature branch has not been deployed to the production panel.

## Telegram bridge
- Bot repository: https://github.com/trehsan1-creator/farzam-bot-v2
- Bot branch: `feat/moneymap-bridge-security`.
- Changes include authentication-before-persistence, non-persistence of first-login codes/control messages, trusted employee name/role snapshots, update-ID deduplication/cursor, webhook-secret fail-closed behavior and active-recipient checks on outbound sends.
- Bot smoke CI passed. The test covered unknown senders, first-login access-code privacy, trusted identity, duplicate updates, commands/callbacks, outbound allowlist and clean failure without a Telegram token.
- Bot changes are on a feature branch and have not been merged or deployed to the live Telegram bot.
- The bot must remain a thin transport and must never store the MoneyMap MCP key. Muse reads authenticated bot events through the PIP API and calls MoneyMap MCP directly.

## Remaining work / known limitations
1. Issue/rotate a one-time MCP bearer key for the Muse runtime and configure the endpoint there. Never place the key in the Telegram bot, browser bundle or Git repository.
2. Run an end-to-end test from an authorized Telegram account through Muse, MoneyMap reads, task creation, proposal approval and reply.
3. Review and merge the MoneyMap and bot feature branches after preview/runtime verification. Production deployment has not been performed.
4. Per-Telegram-user MoneyMap scopes are not yet synchronized. In this MVP, active bot employees share the single `muse.ai` workspace scope. Add an external-identity mapping and granular permissions before exposing different roles.
5. Supabase Auth leaked-password protection is still disabled. The database advisor reports this as the only current security warning; it must be enabled in Supabase Dashboard → Authentication → Settings → Password Security.
6. Reconcile missing historical migration files from a verified schema snapshot.
7. Re-run Supabase advisors after the first real MCP usage. The 41 unused-index notices are informational and expected while the dataset/agent traffic is small; do not drop indexes solely because they have not yet been used.

## Continuation instruction
At the start of a new chat, read this file first, inspect the latest branch commits, Supabase migrations and Edge Function version, then continue from the remaining work. Do not assume the feature branch is merged or the Telegram/Muse runtime is connected until a live end-to-end test proves it.
