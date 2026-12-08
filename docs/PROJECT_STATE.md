# MoneyMap — Project State / Handoff

Last updated: 2026-12-08 13:22 UTC

## Source of truth
- Repository: https://github.com/trehsan1-creator/moneymap
- Production panel: https://money-map-panel.vercel.app
- Backend: Supabase project `money-map-core` (`vybnumkdodmxzyeugbuz`)
- Production workspace slug: `money-map`
- Default locale/timezone: `fa-IR` / `Asia/Tehran`
- Default branch: `main`
- Structured-profile / Agent MVP PR #2 is merged. Main includes the AppuBot MCP compatibility update.
- Production UI deployment was previously published to the main panel domain above.

## Product scope
MoneyMap is a Persian RTL business-network intelligence workspace for organizations, people, relationships, sectors, sources, locations, market signals and opportunities. It is being extended into a controlled SaaS + Agentic workspace with a shared database interface for the panel, AppuBot agents and future authorized Telegram workflows.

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

## Agentic MVP — AppuBot integration

- Current external agent client: AppuBot (not Muse).
- Production agent identity: `appubot.ai`, display name `AppuBot — MoneyMap`, workspace-scoped, `access_mode=intake`, 11 allowed scopes.
- Legacy `muse.ai` registry identity remains for history, but its production credentials have been revoked. Do not configure AppuBot with Muse credentials.
- MCP Edge Function: `moneymap-mcp`, status ACTIVE, deployed version 8.
- Endpoint: `https://vybnumkdodmxzyeugbuz.supabase.co/functions/v1/moneymap-mcp`
- Transport: Streamable HTTP, stateless.
- Protocol compatibility:
  - Standard MCP `2025-11-25` handshake for AppuBot (initialize → notifications/initialized → tools/list → tools/call).
  - Existing MoneyMap custom `2026-07-28` protocol contract retained for previous clients.
- Authentication: `Authorization: Bearer <APPUBOT_MONEYMAP_TOKEN>`; only SHA-256 token hashes are stored in `public.agent_credentials`.
- Active AppuBot credential prefix: `mmk_d6dc706e995d`; expires 2027-01-07 UTC. Hash verified against the issued token; plaintext is not stored in Git or the database.
- Previous active production Muse credential was revoked during AppuBot onboarding.
- 13 tools are exposed when all 11 scopes are granted:
  - Reads: `search_network`, `get_entity_profile`, `search_entity_facts`, `search_interactions`, `search_market_signals`, `search_market_opportunities`, `search_sources`.
  - Queue: `create_research_task`, `claim_next_agent_task`, `list_agent_tasks`, `complete_agent_task`.
  - Proposals: `propose_entity_update`, `execute_approved_action`.
- Approved proposal types: `create_entity`, `add_key_person`, `add_ecosystem_role`, `link_source`, `add_entity_fact`.
- Task claiming is atomic using row locking and `SKIP LOCKED`.
- No arbitrary SQL tool exists. Reads are workspace-scoped; confidential/restricted entity data and sources are excluded. Contact records carry permission state.
- All profile writes are proposal-first. Only owner/admin approval allows execution.
- AppuBot connector setup guide: `docs/APPUBOT_MONEYMAP_SETUP_FA.md`.
- AppuBot client connection has not yet been completed by the owner; `last_used_at` is still null and no production tool-call log exists. The server-side identity and key are ready, but do not claim end-to-end connectivity until AppuBot reports Connected and a live read is logged.

## UI and deployment

- Added `/agents` Agent Center route and navigation entry.
- Added Agent Center task creation, task history, pending proposal review and execution log display.
- Added responsive structured profile editors and permission-aware delete controls.
- MoneyMap GitHub Actions TypeScript check and production build passed for the feature branch before merge.
- Structured-profile / Agent MVP PR #2 was merged into `main` (merge commit `44f48636c4f5eeeb21cc8c33cdf2a1c24f926c1b`).
- AppuBot MCP compatibility was committed directly to `main` (commit `28cb7d57e202d514a51f2c9008b18ddcd04ecfa9`).
- AppuBot setup documentation was committed to `main` (commit `3ade66ca3132bdca20b4f7cfc6f9d8217e2403c`).
- Supabase Edge Function `moneymap-mcp` is deployed and ACTIVE at version 7.
- Production panel: https://money-map-panel.vercel.app
- QA fixtures remain isolated in `money-map-qa`; never point production AppuBot credentials at the QA workspace.

## Telegram bridge

- Bot repository: https://github.com/trehsan1-creator/farzam-bot-v2
- Security/intake PR #2 was merged into `main` (merge commit prefix `d9459bc`).
- Changes include authentication-before-persistence, non-persistence of first-login codes/control messages, trusted employee name/role snapshots, update-ID deduplication/cursor, webhook-secret fail-closed behavior and active-recipient checks on outbound sends.
- Bot smoke CI passed all 15 checks before merge.
- The live Telegram bot has not yet been deployed or tested end-to-end with MoneyMap.
- AppuBot has its own Telegram channel feature, but that is separate from the existing Farzam Bot v2 bridge. Do not assume the two are connected.
- The Telegram transport must never store the MoneyMap MCP key. AppuBot should hold the MCP credential in its connector's secure local settings.

## Remaining work / known limitations

1. In AppuBot `Settings → Apps → Add custom connector → Remote`, add the MoneyMap endpoint using Streamable HTTP and the AppuBot Bearer token delivered once to the owner. Or paste the JSON config from `docs/APPUBOT_MONEYMAP_SETUP_FA.md`.
2. Assign the MoneyMap connector only to the dedicated MoneyMap bot; review tool toggles and keep it off for unrelated bots.
3. Verify AppuBot shows `Connected` and discovers all 13 tools. Then run a read-only `search_network` request and confirm `last_used_at` and `agent_execution_logs` update for `appubot.ai`.
4. Create a test research task from AppuBot and verify it appears in MoneyMap Agent Center. Test a profile proposal and confirm it remains pending until owner/admin approval.
5. Visually inspect the protected Vercel Preview using the owner's Vercel session.
6. Deploy and test Farzam Bot v2 separately if the legacy Telegram bridge is still required; AppuBot's own Telegram channel is a separate path.
7. Per-Telegram-user MoneyMap scopes are not yet synchronized. Add an external-identity mapping and granular permissions before exposing different roles.
8. Supabase Auth leaked-password protection is still disabled. The database advisor reports this as the only current security warning; enable it in Supabase Dashboard → Authentication → Settings → Password Security.
9. Reconcile missing historical migration files from a verified schema snapshot.
10. Re-run Supabase advisors after real AppuBot traffic. The unused-index notices are informational while dataset/agent traffic is small; do not drop indexes solely because they have not yet been used.

## Continuation instruction
At the start of a new chat, read this file first, inspect the latest branch commits, Supabase migrations and Edge Function version, then continue from the remaining work. Confirm AppuBot's live MCP handshake and tool call before claiming connectivity; do not assume the Telegram bridge is deployed.


## AppuBot MCP compatibility correction (2026-12-08)

- AppuBot desktop pins `@modelcontextprotocol/sdk` 1.32.1. Its default protocol version is `2025-11-25`, not `2025-06-18`.
- An initial v7 compatibility attempt targeted the wrong protocol version and caused the gateway to reject AppuBot's `initialize` request for missing `Mcp-Method`.
- Fixed in Edge Function v8 and commit `87d0a939c317f421dfb196c459027df19db45348`: AppuBot mode now recognizes `2025-11-25`; no `Mcp-Method` / `Mcp-Name` requirement is imposed on the 2025 handshake.
- The deployment is ACTIVE. Runtime handshake and tool-call verification still require AppuBot to retry; the credential's `last_used_at` has not yet been observed after the fix.
