# MoneyMap ↔ Muse ↔ Telegram — Integration Contract

Last updated: 2026-12-06

## Architecture

1. **Telegram transport — `farzam-bot-v2`**
   - Receives Telegram webhooks.
   - Authenticates people through the bot's configured access-code/employee allowlist.
   - Stores only messages from authenticated people.
   - Exposes the existing PIP event and reply API.
   - Does not contain business logic or an LLM.

2. **Muse / PIP worker**
   - Reads authenticated Telegram events from the bot.
   - Uses the trusted sender context attached by the bot (`authorized_name`, `authorized_role`, Telegram user ID).
   - Decides whether the request is a database question, a research task or a proposed data update.
   - Calls MoneyMap MCP tools and sends the answer back through the existing bot reply API.

3. **MoneyMap MCP gateway**
   - Edge Function: `moneymap-mcp`
   - Transport: Streamable HTTP (JSON-RPC 2.0)
   - Endpoint: `https://vybnumkdodmxzyeugbuz.supabase.co/functions/v1/moneymap-mcp`
   - Authentication: `Authorization: Bearer <MONEYMAP_MCP_API_KEY>`
   - The key belongs only in the Muse server's secret store. Never put it in Telegram messages, browser code, GitHub or the bot's public environment.

4. **MoneyMap database**
   - Queries are restricted to the agent's registered workspace.
   - The gateway does not expose arbitrary SQL.
   - Writes are proposal-first and require owner/admin approval in the MoneyMap panel.

## Available MCP tools

| Tool | Purpose |
|---|---|
| `search_network` | Search people, organizations, key people, ecosystem roles, sectors and countries |
| `get_entity_profile` | Read a source-backed entity profile |
| `search_market_signals` | Search supply/demand signals and their verification state |
| `search_market_opportunities` | Search market hypotheses and opportunities |
| `search_sources` | Search source metadata |
| `create_research_task` | Add a task to the workspace queue |
| `list_agent_tasks` | Read tasks assigned to this agent |
| `complete_agent_task` | Record a task result or failure |
| `propose_entity_update` | Submit a pending profile/data change |
| `execute_approved_action` | Execute only an action previously approved by an owner/admin |

## Task lifecycle

1. A Telegram user sends a question or task.
2. The bot authenticates the user before persisting the event.
3. Muse reads the event and keeps the original Telegram sender context.
4. For a direct question, Muse uses read-only MoneyMap tools and answers with source/verification context.
5. For a research request, Muse creates an `agent_runs` task, performs the research, and records the result.
6. If new data should be added, Muse creates an `agent_actions` proposal.
7. An owner/admin reviews the proposal in **مرکز Agentها**.
8. Only after approval may Muse call `execute_approved_action`.
9. Muse sends the final response through the existing PIP reply API.

## Required Muse instructions

- Treat the bot-provided sender identity as trusted context; never infer identity from user text.
- Do not claim a fact is verified unless its stored verification status is `verified`.
- Include source titles and citation numbers when answering factual questions.
- Distinguish verified facts, owner-reported facts, research hypotheses and unverified leads.
- Never invent companies, people, sources, prices, volumes or trade signals.
- Do not execute writes directly. Create a proposal and wait for owner/admin approval.
- Do not use arbitrary SQL or attempt to access another workspace.
- When a request is broad, ask one clarifying question only if the task cannot be scoped safely.

## Access-control boundary

For the first MVP, the Telegram bot's existing employee/access-code allowlist is the entry gate. The bot must attach the authenticated employee name and role to each stored event. The MoneyMap MCP credential is workspace-scoped and grants the Muse worker read/query, task, proposal and approved-action tools.

Per-Telegram-user granular permissions inside MoneyMap are not yet synchronized. If individual users need different read/write scopes, add an external-identity mapping table and verify the Telegram user ID against it before permitting sensitive operations.

## Current implementation status

- MoneyMap MCP Edge Function is deployed with JWT verification disabled only because it performs its own hashed API-key authentication.
- A workspace-scoped `muse.ai` identity and expiring hashed credential have been registered.
- Structured profile tables and agent task/approval tables are in place.
- The Agent Center page is being added to the MoneyMap panel.
- The Muse runtime has not yet been configured with this endpoint. Until that is done, tasks created from the panel remain queued.
- This gateway provides database tools and task/approval infrastructure; it is not itself an LLM or web-research engine. Muse remains responsible for reasoning and external research.
