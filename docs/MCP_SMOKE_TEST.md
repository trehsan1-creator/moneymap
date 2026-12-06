# MoneyMap MCP — Smoke Test

This test validates the live Edge Function handshake and a read-only network query. Run it from a server/terminal that can reach Supabase. Do not paste the API key into source control, Telegram or browser JavaScript.

## Environment

```bash
export MONEYMAP_MCP_URL="https://vybnumkdodmxzyeugbuz.supabase.co/functions/v1/moneymap-mcp"
export MONEYMAP_MCP_API_KEY="paste-the-one-time-key-from-the-owner's secure message"
```

All requests use these common headers:

```bash
-H "Authorization: Bearer $MONEYMAP_MCP_API_KEY" \
-H "Content-Type: application/json" \
-H "Accept: application/json, text/event-stream" \
-H "MCP-Protocol-Version: 2026-07-28"
```

The request metadata is:

```json
{
  "io.modelcontextprotocol/protocolVersion": "2026-07-28",
  "io.modelcontextprotocol/clientInfo": { "name": "moneymap-smoke-test", "version": "1.0.0" },
  "io.modelcontextprotocol/clientCapabilities": {}
}
```

## 1. Discover the server

```bash
curl -sS "$MONEYMAP_MCP_URL" -X POST \
  -H "Authorization: Bearer $MONEYMAP_MCP_API_KEY" \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -H "MCP-Protocol-Version: 2026-07-28" \
  -H "Mcp-Method: server/discover" \
  --data '{
    "jsonrpc":"2.0",
    "id":1,
    "method":"server/discover",
    "params":{"_meta":{
      "io.modelcontextprotocol/protocolVersion":"2026-07-28",
      "io.modelcontextprotocol/clientInfo":{"name":"moneymap-smoke-test","version":"1.0.0"},
      "io.modelcontextprotocol/clientCapabilities":{}
    }}
  }'
```

Expected: HTTP 200, `protocolVersions: ["2026-07-28"]`, server name `MoneyMap MCP`.

## 2. List available tools

Use the same headers with `Mcp-Method: tools/list` and this body:

```json
{
  "jsonrpc":"2.0",
  "id":2,
  "method":"tools/list",
  "params":{"_meta":{
    "io.modelcontextprotocol/protocolVersion":"2026-07-28",
    "io.modelcontextprotocol/clientInfo":{"name":"moneymap-smoke-test","version":"1.0.0"},
    "io.modelcontextprotocol/clientCapabilities":{}
  }}
}
```

Expected: tools filtered by the `muse.ai` workspace scopes.

## 3. Run a read-only search

Use the same common headers, plus:

```bash
-H "Mcp-Method: tools/call" \
-H "Mcp-Name: search_network"
```

Body:

```json
{
  "jsonrpc":"2.0",
  "id":3,
  "method":"tools/call",
  "params":{
    "_meta":{
      "io.modelcontextprotocol/protocolVersion":"2026-07-28",
      "io.modelcontextprotocol/clientInfo":{"name":"moneymap-smoke-test","version":"1.0.0"},
      "io.modelcontextprotocol/clientCapabilities":{}
    },
    "name":"search_network",
    "arguments":{"query":"افغانستان","country_code":"AF","limit":10}
  }
}
```

Expected: JSON text content with workspace-scoped records and pagination metadata.

## Troubleshooting

- `401 unauthorized`: wrong, revoked or expired bearer key.
- `403 origin_not_allowed`: this gateway is server-to-server; send the request from Muse/server code without a browser `Origin` header.
- `400 Header mismatch`: ensure `Mcp-Method` matches `method`, `MCP-Protocol-Version` matches request metadata, and `Mcp-Name` matches `params.name` for `tools/call`.
- `406`: include both `application/json` and `text/event-stream` in `Accept`.
- `isError: true` from a tool: inspect the returned error text and the Agent Center execution log.

This is a read-only smoke test. Do not test write proposals against production data; use the isolated `money-map-qa` workspace for panel/UI testing.
