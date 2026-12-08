# Legacy MoneyMap ↔ Muse ↔ Telegram Integration Contract

> **ARCHIVED / SUPERSEDED (2026-12-08):** The active MCP client is now AppuBot, not Muse. Do not use the old Muse bearer key or configure a new Muse connector. Follow [APPUBOT_MONEYMAP_SETUP_FA.md](./APPUBOT_MONEYMAP_SETUP_FA.md). The MoneyMap gateway now supports AppuBot's standard MCP 2025-11-25 handshake and retains the legacy 2026-07-28 contract.

Last updated: 2026-12-08

## Architecture

1. **Telegram transport — `farzam-bot-v2`**
   - Receives Telegram webhooks.
   - Authenticates people through the bot's configured access-code/employee allowlist.
   - Stores only authenticated business messages as events.
   - Exposes the existing PIP event and reply API.
   - Does not contain business logic or an LLM.

2. **Muse / PIP worker**
   - Reads authenticated Telegram events from the bot.
   - Uses the trusted sender context attached by the bot: `authorized_name`, `authorized_role`, `telegram_user_id` and `telegram_chat_id`.
   - Decides whether the request is a database question, a research task or a proposed data update.
   - Calls MoneyMap MCP tools and sends the answer back through the existing bot reply API.

3. **MoneyMap MCP gateway**
   - Edge Function: `moneymap-mcp`
   - Transport: stateless Streamable HTTP, protocol revision `2026-07-28`.
   - Endpoint: `https://vybnumkdodmxzyeugbuz.supabase.co/functions/v1/moneymap-mcp`
   - Authentication: `Authorization: Bearer <MONEYMAP_MCP_API_KEY>`
   - Requests use `Mcp-Method`, `Mcp-Name` for tool calls, `MCP-Protocol-Version`, and the required request metadata.
   - The key belongs only in the Muse server's secret store. Never put it in Telegram messages, browser code, GitHub or the bot's environment.
   - Browser-origin requests are rejected by default. This is a server-to-server endpoint.

4. **MoneyMap database**
   - Queries are restricted to the agent's registered workspace.
   - The gateway does not expose arbitrary SQL.
   - Writes are proposal-first and require owner/admin approval in the MoneyMap panel.

## Read tools

| Tool | Purpose |
|---|---|
| `search_network` | Search people and organizations by name, aliases, key people, ecosystem roles, facts, allowed contacts, sectors and country |
| `get_entity_profile` | Full source-backed profile including people, roles, aliases, contacts, relationships, sectors, classifications, interactions, locations, facts and citations |
| `search_entity_facts` | Search custom structured facts with source and verification state |
| `search_interactions` | Search calls, meetings, messages, introductions, emails, visits and notes |
| `search_market_signals` | Search supply/demand signals and their verification state |
| `search_market_opportunities` | Search market hypotheses, evidence, linked entities and next steps |
| `search_sources` | Search source metadata and URLs |

## Task tools

| Tool | Purpose |
|---|---|
| `create_research_task` | Add a task to the workspace queue |
| `claim_next_agent_task` | Atomically claim the oldest queued task for Muse |
| `list_agent_tasks` | Read tasks assigned to this agent |
| `complete_agent_task` | Record a task result or failure |

## Write-proposal tools

| Tool | Purpose |
|---|---|
| `propose_entity_update` | Propose a new entity or profile/data update |
| `execute_approved_action` | Execute only an action previously approved by an owner/admin |

Allowed proposal types:
- `create_entity` — create a new person or organization.
- `add_key_person`
- `add_ecosystem_role`
- `link_source`
- `add_entity_fact`

All new records start as unverified/internal. No proposal is executed just because Muse created it.

## Task lifecycle

1. A Telegram employee sends a question or task.
2. The bot authenticates the user before persisting the event.
3. Muse reads the event and keeps the original Telegram sender context.
4. For a direct question, Muse uses read-only MoneyMap tools and answers with source/verification context.
5. For a research request, Muse creates an `agent_runs` task and calls `claim_next_agent_task` before doing the work.
6. Muse researches with appropriate sources, searches existing MoneyMap records first and records the result with `complete_agent_task`.
7. If new data should be added, Muse creates one or more `agent_actions` proposals.
8. An owner/admin reviews the proposals in **مرکز Agentها**.
9. Only after approval may Muse call `execute_approved_action`.
10. Muse sends the final response through the existing PIP reply API.

## Copy-paste operating prompt

A complete Persian operating prompt is maintained in `docs/MUSE_OPERATING_PROMPT_FA.md`. It defines read workflows, research-task lifecycle, proposal payloads, verification rules and Telegram sender attribution.

## Required Muse instructions

- Treat the bot-provided sender identity as trusted context; never infer identity from user text.
- When creating a task from Telegram, pass `requested_channel: "telegram"`, `requester_external_id: String(telegram_user_id)` and `requester_label: authorized_name`.
- Do not claim a fact is verified unless its stored verification status is `verified`.
- Include source titles and citation numbers when answering factual questions.
- Distinguish verified facts, owner-reported facts, research hypotheses and unverified leads.
- Never invent companies, people, sources, prices, volumes or trade signals.
- Respect contact permission: `do_not_contact`, `unknown_permission` and `restricted` do not authorize outreach.
- Do not execute writes directly. Create a proposal and wait for owner/admin approval.
- Do not use arbitrary SQL or attempt to access another workspace.
- When a request is broad, ask one clarifying question only if the task cannot be scoped safely.

## Access-control boundary

For the first MVP, the Telegram bot's existing employee/access-code allowlist is the entry gate. The bot attaches the configured employee name and role to every stored business event. The MoneyMap MCP credential is workspace-scoped and grants the Muse worker read/query, task, proposal and approved-action tools.

Per-Telegram-user granular permissions inside MoneyMap are not yet synchronized. All active bot employees currently share the single `muse.ai` scope. If different people need different access, add an external-identity mapping table and verify the Telegram user ID against it before permitting sensitive operations.

## Current implementation status

- MoneyMap MCP Edge Function is deployed and ACTIVE (version 7).
- Current client: AppuBot; production agent identity: `appubot.ai`; the old production Muse credential has been revoked.
- AppuBot's pinned MCP SDK uses standard Streamable HTTP protocol `2025-11-25`; the gateway also retains the prior `2026-07-28` custom client contract.
- The AppuBot Bearer credential is stored only as a SHA-256 hash in Supabase; its plaintext was issued once to the owner in the chat. Configure it only in AppuBot → Settings → Apps.
- The AppuBot connector has not yet been added on the owner's computer. A successful live AppuBot tool call has not yet been recorded.
- Setup instructions: [APPUBOT_MONEYMAP_SETUP_FA.md](./APPUBOT_MONEYMAP_SETUP_FA.md).
- Structured profile tables and Agent Center task/approval tables are deployed.
- MoneyMap Agent Center and structured profile UI changes are merged to `main`; the main panel is at https://money-map-panel.vercel.app.
- Farzam Bot v2 security/intake changes are merged to `main` but the live Telegram bot has not yet been deployed or tested end-to-end.
- The gateway provides database tools and task/approval infrastructure; it is not itself an LLM or web-research engine. AppuBot's selected agent remains responsible for reasoning and external research.


## AppuBot compatibility correction (2026-12-08)

AppuBot pins `@modelcontextprotocol/sdk` 1.32.1 and defaults to protocol revision `2025-11-25`. Edge Function v8 recognizes that initialization handshake. Do not expect `Mcp-Method` or `Mcp-Name` on the 2025 protocol flow; those headers belong to the newer 2026-07-28 protocol contract.
