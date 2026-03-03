# Customer.io MCP Intelligence Server

Read-only MCP server that gives conversational, natural-language access to live Customer.io data. Built for Phase 1 of the Intelligence Sprint.

---

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Configure credentials
cp .env.example .env
# Edit .env with your Customer.io App API Key and Site ID

# 3. Build
npm run build

# 4. (Optional) Seed test data into Customer.io
npm run seed

# 5. Run tests against the live API
npm test

# 6. Start the server
npm start
```

---

## Prerequisites

- **Node.js** >= 18 (uses native `fetch`)
- **Customer.io account** with API access enabled
- Two API keys from Customer.io Settings > API Credentials:
  - **App API Key** — used by the MCP server to read data
  - **Track API Key** — only needed if you run the seed script

---

## Environment Variables

Create a `.env` file in the project root (already git-ignored):

```
CUSTOMERIO_APP_API_KEY=your_app_api_key
CUSTOMERIO_SITE_ID=your_site_id
CUSTOMERIO_TRACK_API_KEY=your_track_api_key    # only for seed script

# EU datacenter:
CUSTOMERIO_BASE_URL=https://api-eu.customer.io/v1
CUSTOMERIO_BETA_URL=https://beta-api-eu.customer.io/v1

# US datacenter (use these instead if your account is US-based):
# CUSTOMERIO_BASE_URL=https://api.customer.io/v1
# CUSTOMERIO_BETA_URL=https://beta-api.customer.io/v1
```

> **How to tell which datacenter you're on:** If you get a `301 wrong datacenter` error, switch to the other set of URLs.

---

## npm Scripts

| Command | What it does |
|---|---|
| `npm run build` | Compiles TypeScript to `dist/` |
| `npm start` | Starts the MCP server on stdio |
| `npm run dev` | Runs the server via ts-node (no build step) |
| `npm run seed` | Populates Customer.io with 15 test users |
| `npm test` | Runs the 14-tool test suite against the live API |

---

## Connecting the Server

The server uses **stdio transport** (stdin/stdout JSON-RPC). It's designed to be connected to by an MCP client.

### Cursor IDE

Add to `.cursor/mcp.json` in your project root:

```json
{
  "mcpServers": {
    "customerio": {
      "command": "node",
      "args": ["/absolute/path/to/dist/index.js"],
      "env": {
        "CUSTOMERIO_APP_API_KEY": "your_app_api_key",
        "CUSTOMERIO_BASE_URL": "https://api-eu.customer.io/v1",
        "CUSTOMERIO_BETA_URL": "https://beta-api-eu.customer.io/v1"
      }
    }
  }
}
```

### Claude Desktop

Add to `~/Library/Application Support/Claude/claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "customerio": {
      "command": "node",
      "args": ["/absolute/path/to/dist/index.js"],
      "env": {
        "CUSTOMERIO_APP_API_KEY": "your_app_api_key",
        "CUSTOMERIO_BASE_URL": "https://api-eu.customer.io/v1",
        "CUSTOMERIO_BETA_URL": "https://beta-api-eu.customer.io/v1"
      }
    }
  }
}
```

### Docker

```bash
docker build -t customerio-mcp .
docker run \
  -e CUSTOMERIO_APP_API_KEY=your_key \
  -e CUSTOMERIO_BASE_URL=https://api-eu.customer.io/v1 \
  -e CUSTOMERIO_BETA_URL=https://beta-api-eu.customer.io/v1 \
  customerio-mcp
```

---

## Tools (14 total)

### Category A — User Data (atomic lookups)

| Tool | Description | Input |
|---|---|---|
| `get_user_by_email` | Look up user by email | `email` |
| `get_user_by_id` | Look up user by ID | `id` |
| `get_users_by_segment` | List users in a segment | `segment_id` |
| `get_users_by_last_active_range` | Users active in a date range | `start_date`, `end_date` |
| `get_users_by_attribute` | Users matching an attribute | `attribute`, `value` |

### Category B — Engagement & Campaigns

| Tool | Description | Input |
|---|---|---|
| `get_campaigns` | List all campaigns | `active_only?` |
| `get_campaign_metrics` | Delivery/engagement metrics | `campaign_id` |
| `get_broadcasts` | List all broadcasts | none |
| `get_message_performance` | Per-message performance | `campaign_id` |

### Category C — Intelligence (derived/synthetic)

| Tool | Description | Input |
|---|---|---|
| `get_churned_users` | Users inactive > 90 days | none |
| `get_active_users` | Users active within 30 days | none |
| `compare_active_vs_churned_attributes` | Compare attribute distributions | `attributes[]` |
| `calculate_revenue_leak` | Revenue lost to churn | `period_days?` |
| `get_attribute_distribution` | Value distribution of an attribute | `attribute` |

Plus a helper tool `select_tools_for_intent` that picks the 3–5 most relevant tools for a natural-language query.

---

## Testing

### Automated test suite

```bash
npm test
```

This spawns the MCP server, sends JSON-RPC calls for every tool, and validates responses. Expected output:

```
=== Customer.io MCP Tool Testing Checklist ===

  PASS  get_user_by_email — known user
  PASS  get_user_by_id — known user
  PASS  get_users_by_segment — segment 1
  PASS  get_users_by_last_active_range — last 30 days
  PASS  get_users_by_attribute — plan=enterprise
  PASS  get_campaigns — list all
  PASS  get_broadcasts — list all
  PASS  get_churned_users — semantic: >90 days
  PASS  get_active_users — semantic: <=30 days
  PASS  compare_active_vs_churned_attributes — plan
  PASS  calculate_revenue_leak — default 90-day window
  PASS  get_attribute_distribution — plan
  PASS  select_tools_for_intent — churn query
  PASS  get_user_by_email — invalid input (no @)

=== Results: 14 passed, 0 failed out of 14 ===
```

### Manual smoke test

```bash
# Verify handshake
echo '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2024-11-05","capabilities":{},"clientInfo":{"name":"test","version":"1.0.0"}}}' | node dist/index.js 2>/dev/null
```

You should see a JSON response with `serverInfo.name: "customerio-intelligence"`.

### Seeding test data

If your Customer.io workspace is empty, run `npm run seed` to create 15 users across all cohorts (active, at-risk, churned) with varied plans, subscription values, and lead scores.

---

## Safety

This server is **strictly read-only**:

- The HTTP client only allows `GET` requests and one whitelisted `POST` (the Customer.io search endpoint, which is semantically a query, not a write).
- No `PUT`, `PATCH`, or `DELETE` requests are possible.
- Every tool validates inputs with Zod schemas before execution.
- Every tool invocation is logged with tool name, input, result, and duration.

---

## Project Structure

```
src/
  index.ts                 — Entry point, stdio transport
  mcpServer.ts             — MCP server: registers tools, resources, prompts
  toolRouter.ts            — Intent-based tool selector + executor with logging
  types/
    tool.ts                — ToolDefinition, ToolResult interfaces
    customerio.ts          — Customer.io domain types
  semantic/
    definitions.ts         — Semantic layer constants + helper predicates
  services/
    customerio.service.ts  — Read-only Customer.io API client
    logger.service.ts      — Structured invocation logger
  tools/
    registry.ts            — Lazy-loading tool registry (dynamic imports)
    category-a/            — User Data tools (5)
    category-b/            — Engagement tools (4)
    category-c/            — Intelligence tools (5)
scripts/
  seed.ts                  — Populate Customer.io with test users
  test-tools.ts            — Automated test runner for all tools
```

---

## Semantic Layer

All business logic uses consistent definitions from `src/semantic/definitions.ts`:

| Term | Definition |
|---|---|
| Churned User | `last_active_at` > 90 days ago |
| Active User | `last_active_at` <= 30 days ago |
| At-Risk User | 30 < `last_active_at` <= 90 days ago |
| MRR | Sum of `subscription_value` for active users |
| Revenue Leak | `subscription_value` of churned users in last 90 days |
| Qualified Lead | `lead_score` >= 70 |

**Data rules:** missing `subscription_value` = 0, all dates UTC, never infer revenue without the attribute.

---

## Current Interface

Phase 1 delivers the MCP server backend only. The web chat UI is deferred to a future sprint.

**How to use it now:**
- **Cursor IDE** — The repo includes `.cursor/mcp.json`. Open this project in Cursor, and the MCP server connects automatically. Ask questions in the chat like "show me churned users" or "how much revenue are we losing to churn."
- **Claude Desktop** — Add the server config to `~/Library/Application Support/Claude/claude_desktop_config.json` (see the Connecting the Server section above).

**Why no web UI yet:** The MCP server is the product. Cursor and Claude Desktop are full-featured natural-language interfaces that already exist. A hosted web chat can be added in ~2 hours with Next.js + Vercel AI SDK when the CMO needs a shareable link.
