# MoneyMap — Project State / Handoff

Last updated: 2026-12-06 13:55 UTC

## Source of truth
- Repository: https://github.com/trehsan1-creator/moneymap
- Production panel: https://moneymap-atifarzam.vercel.app
- Backend: Supabase project `money-map-core` (`vybnumkdodmxzyeugbuz`)
- Production workspace slug: `money-map`
- Default locale/timezone: `fa-IR` / `Asia/Tehran`
- Feature branch: `feat/structured-profile-agent-mvp`
- Pull request: https://github.com/trehsan1-creator/moneymap/pull/2
- Do not assume the feature branch has been merged or the production panel has been updated.

## Product scope
MoneyMap is a Persian RTL business-network intelligence workspace for organizations, people, relationships, sectors, sources, locations, market signals and opportunities. It is being extended into a controlled SaaS + Agentic workspace with a shared database interface for the panel, Muse and authorized Telegram employees.

## Verified production database baseline
- 18 entities: 16 organizations and 2 people.
- 15 legacy `partner_profile` facts retained for traceability.
- 30 source records.
- 194 audit log rows.
- 19 active sectors and 36 active classifications.
- 0 market signals and 0 market opportunities in the production workspace at the baseline audit.
- Structured profile migration produced 40 key-person rows, 15 ecosystem-role rows and 24 source-linked citation rows.
- No duplicate key-person rows or orphan key-person/role rows were found.
- QA fixtures were not inserted into the production workspace.

## Isolated QA preview workspace
- Workspace: `MoneyMap QA Preview`
- Slug: `money-map-qa`
- Workspace ID: `863a2d4d-1589-4cad-9588-ef51d5460f19`
- The existing workspace owner is an active owner member.
- Contains clearly labeled synthetic fixtures only: one organization, one person, one source, one sector, a key person, an ecosystem role, citation 33, one location, one sector link, one relationship, one contact point, one interaction, one market signal, one market opportunity, one Muse QA agent, one queued task, one pending proposal and one execution-log row.
- A simulated authenticated RLS check confirmed the owner can read the QA entities, key people, roles, agent run, action and execution log.
- The Vercel Preview environment overrides only `NEXT_PUBLIC_WORKSPACE_ID` to this QA workspace. Production and development keep the original production workspace ID.

## Database migrations applied to the production Supabase project
- `20261206130658_add_structured_profiles_and_agent_mvp`
- `20261206130943_execute_human_approved_agent_actions`
- `20261206132623_agent_queue_claim_full_search_and_entity_create`
- `20261206133150_validate_agent_create_entity_payloads`

The repository contains matching migration files for these changes. Older historical migration records are not all represented in this repository yet; do not invent missing SQL. Reconcile from a verified schema snapshot before attempting a full clean-room migration.

## Structured entity profiles
- `key_people` → `entity_key_people`: one independently editable person record per row, with title, optional person-entity link, source, verification status, confidence and visibility.
- `role_in_ecosystem` → `entity_ecosystem_roles`: one independently editable role record per row, with category, source, verification status, confidence and validity dates.
- `citation_numbers` → existing `entity_source_links`: citation numbers linked to actual source records.
- Known country and website values were copied to existing profile/location fields where values were valid. The legacy JSON fact remains unchanged as historical evidence.
- Entity detail UI renders structured people, roles and citations. Editors can add/update and change verification status; only owners/admins see delete controls. Verified records require a linked source.

## Agentic MVP
- Active agent identity: `muse.ai`, workspace-scoped, `access_mode=intake`.
- MCP Edge Function: `moneymap-mcp`, status ACTIVE, deployed version 5.
- Endpoint: `https://vybnumkdodmxzyeugbuz.supabase.co/functions/v1/moneymap-mcp`
- Protocol: stateless Streamable HTTP, revision `2026-07-28`.
- Authentication: dedicated bearer API key; only SHA-256 token hashes are stored in `public.agent_credentials`.
- One active key was rotated and issued. Prefix: `mmk_e2fedad9b9a2`; expires 2027-01-05 UTC. The plaintext key is not stored in the repository or database; it was issued once to the owner in the chat.
- Tools:
  - Reads: `search_network`, `get_entity_profile`, `search_entity_facts`, `search_interactions`, `search_market_signals`, `search_market_opportunities`, `search_sources`.
  - Queue: `create_research_task`, `claim_next_agent_task`, `list_agent_tasks`, `complete_agent_task`.
  - Proposals: `propose_entity_update`, `execute_approved_action`.
- Approved proposal types: `create_entity`, `add_key_person`, `add_ecosystem_role`, `link_source`, `add_entity_fact`.
- Task claiming is atomic using row locking and `SKIP LOCKED`.
- No arbitrary SQL tool exists. All reads are workspace-scoped; confidential/restricted entity data and sources are excluded from the MCP read path. Contact records carry permission state and must not be used for outreach unless consent/public-business-contact is recorded.
- All writes are proposal-first. Only owner/admin approval allows execution.

## UI and deployment
- Added `/agents` Agent Center route and navigation entry.
- Added Agent Center task creation, task history, pending proposal review and execution log display.
- Added responsive structured profile editors and permission-aware delete controls.
- MoneyMap GitHub Actions TypeScript check and production build passed.
- Vercel Preview deployment is READY: https://moneymap-328ts5ipy-atifarzam.vercel.app
- Preview branch: `feat/structured-profile-agent-mvp`; commit: `02e75ba4deed5b793ef726fce5fe2bd30ffaf97c`.
- The preview is Vercel-protected. Open it while signed into the owner's Vercel account. It uses the isolated `money-map-qa` workspace, not the production workspace.
- The existing Vercel production project is not Git-linked; the production panel has not been redeployed.
- PR #2 is open; it has not been merged.

## Telegram bridge
- Bot repository: https://github.com/trehsan1-creator/farzam-bot-v2
- Bot branch: `feat/moneymap-bridge-security`
- Pull request: https://github.com/trehsan1-creator/farzam-bot-v2/pull/2
- Changes include authentication-before-persistence, non-persistence of first-login codes/control messages, trusted employee name/role snapshots, update-ID deduplication/cursor, webhook-secret fail-closed behavior and active-recipient checks on outbound sends.
- Bot smoke CI passed all 15 checks.
- Bot changes are on a feature branch and have not been merged or deployed to the live Telegram bot.
- The bot must remain a thin transport and must never store the MoneyMap MCP key. Muse reads authenticated bot events through the PIP API and calls MoneyMap MCP directly.

## Remaining work / known limitations
1. Configure the one-time MCP bearer key in Muse's server-side secret store and connect the endpoint. Do not put the key in Telegram, the bot's environment, browser code or Git.
2. Run an end-to-end test from an authorized Telegram account through Muse, MoneyMap reads, task creation, proposal approval and reply.
3. Visually inspect the protected Vercel Preview using the owner's Vercel session. Automated build is green; this chat could not reuse the owner's browser/OIDC session for pixel-level interaction.
4. Review and merge PR #2 for MoneyMap and PR #2 for the bot after preview/runtime verification. Production bot/UI deployment has not been performed.
5. Per-Telegram-user MoneyMap scopes are not yet synchronized. In this MVP, active bot employees share the single `muse.ai` workspace scope. Add an external-identity mapping and granular permissions before exposing different roles.
6. Supabase Auth leaked-password protection is still disabled. The database advisor reports this as the only current security warning; enable it in Supabase Dashboard → Authentication → Settings → Password Security.
7. Reconcile missing historical migration files from a verified schema snapshot.
8. Re-run Supabase advisors after first real MCP usage. The 41 unused-index notices are informational and expected while dataset/agent traffic is small; do not drop indexes solely because they have not yet been used.

## Continuation instruction
At the start of a new chat, read this file first, inspect the latest branch commits, Supabase migrations and Edge Function version, then continue from the remaining work. Do not assume either PR is merged or the Telegram/Muse runtime is connected until a live end-to-end test proves it.
