# Architecture — How Everything Connects

This document explains the Customer.io MCP Intelligence Server end-to-end: what each piece does, how they connect, the data flow, and the use cases it enables.

---

## The Big Picture

```
┌─────────────────────────────────────────────────────────────┐
│  MCP Client (Claude Desktop / Cursor / Custom App)          │
│  "Show me churned users and how much revenue we're losing"  │
└──────────────────────────┬──────────────────────────────────┘
                           │ JSON-RPC over stdio
                           ▼
┌──────────────────────────────────────────────────────────────┐
│  MCP Server (mcpServer.ts)                                   │
│  ┌──────────┐  ┌───────────┐  ┌──────────┐                  │
│  │ 15 Tools │  │ Resources │  │  Prompt  │                  │
│  └─────┬────┘  └───────────┘  └──────────┘                  │
│        │                                                     │
│        ▼                                                     │
│  Tool Router (toolRouter.ts)                                 │
│  ┌──────────────────┐  ┌─────────────────┐                   │
│  │ Intent Selector  │  │ Execute + Log   │                   │
│  │ (pick 3-5 tools) │  │ (Zod + Logger)  │                   │
│  └────────┬─────────┘  └───────┬─────────┘                   │
│           │                    │                             │
│           ▼                    ▼                             │
│  Tool Registry (registry.ts) — lazy loads via dynamic import │
│  ┌────────────┐ ┌──────────────┐ ┌───────────────┐           │
│  │ Category A │ │  Category B  │ │  Category C   │           │
│  │ User Data  │ │  Engagement  │ │ Intelligence  │           │
│  │ (5 tools)  │ │  (4 tools)   │ │  (5 tools)    │           │
│  └─────┬──────┘ └──────┬───────┘ └───────┬───────┘           │
│        │               │                 │                   │
│        └───────────────┼─────────────────┘                   │
│                        ▼                                     │
│  Semantic Layer (definitions.ts)                             │
│  Churned>90d │ Active<=30d │ AtRisk 30-90d │ MRR │ RevLeak  │
│                        │                                     │
│                        ▼                                     │
│  CustomerIO Service (customerio.service.ts)                  │
│  READ-ONLY — GET + whitelisted POST (search only)            │
└────────────────────────┬─────────────────────────────────────┘
                         │ HTTPS (Bearer auth)
                         ▼
              ┌─────────────────────┐
              │  Customer.io API    │
              │  (EU or US region)  │
              │  App API + Beta API │
              └─────────────────────┘
```

---

## Layer-by-Layer Breakdown

### 1. Entry Point — `src/index.ts`

The server starts here. It:
- Loads environment variables from `.env` via `dotenv/config`
- Creates the MCP server instance
- Connects it to a **stdio transport** (stdin/stdout JSON-RPC)

The stdio transport means this server doesn't run on a port — it communicates via standard input/output, which is how MCP clients (Claude Desktop, Cursor) spawn and talk to it.

### 2. MCP Server — `src/mcpServer.ts`

This is the central registration hub. It creates an `McpServer` instance and registers three things:

**Tools (15):** Each of the 14 business tools + 1 helper (`select_tools_for_intent`). Each tool is registered with a name, description, Zod input schema, and a handler function that delegates to `executeTool()`.

**Resources (2):**
- `customerio://semantic-layer` — Returns the semantic layer definitions as JSON, so an LLM client can understand what "churned" or "MRR" means.
- `customerio://tool-registry` — Returns a list of all available tools with their names, descriptions, and categories.

**Prompts (1):**
- `system` — The system prompt that instructs the AI to be read-only, follow the semantic layer, never fabricate metrics, and return structured bullet summaries.

### 3. Tool Router — `src/toolRouter.ts`

This is the brain that sits between the MCP server and the tool implementations. It has two jobs:

**Intent Selection (`selectToolsForIntent`):** Given a natural-language query like "show me churned users", it scores the query against keyword lists for each tool category (user-data, engagement, intelligence), ranks the categories, and returns the top 3–5 tool names. This is the **lazy loading** mechanism from the spec — it prevents context window bloat by only surfacing relevant tools.

**Execution (`executeTool`):** When a tool is actually called:
1. Lazy-loads the tool implementation from the registry
2. Executes it with the provided input
3. Logs the invocation (tool name, input, result, duration) via `Logger`
4. Returns structured JSON — always `{ success, data, meta }`
5. Catches errors and returns them as `{ success: false }` instead of crashing

### 4. Tool Registry — `src/tools/registry.ts`

Maps tool names to their implementations using **dynamic `import()`** statements. Tools are only loaded into memory when first requested, then cached in a `Map`. This means:
- Server startup is fast (no tools loaded upfront)
- Memory usage scales with actual usage
- Each tool is a self-contained module

### 5. The Tools — `src/tools/category-{a,b,c}/`

Each tool is a single TypeScript file that exports a `ToolDefinition` object with:
- `name` — matches the MCP registration name
- `description` — what the LLM sees
- `category` — which category it belongs to
- `inputSchema` — Zod schema for input validation
- `execute()` — the actual logic

**Category A (User Data)** — Atomic lookups. These call the Customer.io API directly to fetch user profiles, segment members, or filtered user lists.

**Category B (Engagement)** — Campaign and broadcast data. These call the campaigns/broadcasts API endpoints and return metrics.

**Category C (Intelligence)** — Derived/synthetic tools. These are the "smart" tools that don't map 1:1 to an API endpoint. Instead, they:
1. Fetch raw user data from the API
2. Apply semantic layer logic (e.g., filter for `last_active_at > 90 days`)
3. Compute derived metrics (e.g., sum of subscription_value)
4. Return structured insights

### 6. Semantic Layer — `src/semantic/definitions.ts`

This is the **single source of truth** for all business definitions. Every intelligence tool imports from here. Constants:

| Constant | Value | Meaning |
|---|---|---|
| `CHURNED_DAYS` | 90 | User is churned if inactive for > 90 days |
| `ACTIVE_DAYS` | 30 | User is active if active within 30 days |
| `AT_RISK_MIN_DAYS` | 30 | At-risk window starts at 30 days |
| `AT_RISK_MAX_DAYS` | 90 | At-risk window ends at 90 days |
| `QUALIFIED_LEAD_SCORE` | 70 | Lead is qualified if score >= 70 |
| `DEFAULT_SUBSCRIPTION_VALUE` | 0 | Missing subscription_value treated as $0 |
| `REVENUE_LEAK_WINDOW_DAYS` | 90 | Revenue leak calculated over 90 days |

Helper functions: `isChurned()`, `isActive()`, `isAtRisk()`, `safeSubscriptionValue()`, `daysSinceTimestamp()`.

If business definitions change (e.g., churn threshold moves to 60 days), you change one number here and all tools automatically update.

### 7. Customer.io Service — `src/services/customerio.service.ts`

The HTTP client that talks to the Customer.io API. It enforces **read-only access** at the transport level:
- Only `GET` is allowed by default
- `POST` is whitelisted only for `/customers` (Customer.io's search endpoint, which is semantically a query)
- No `PUT`, `PATCH`, or `DELETE` is possible — the code throws before any request is made

It talks to two Customer.io API endpoints:
- **App API** (`api-eu.customer.io/v1`) — Used for customer search
- **Beta API** (`beta-api-eu.customer.io/v1`) — Used for everything else (user attributes, campaigns, broadcasts, segments)

**User hydration pattern:** Customer.io's search endpoint returns only identifiers (id, email, cio_id). To get full user profiles with attributes, the service "hydrates" each user by calling the attributes endpoint individually, in parallel batches of 10.

### 8. Logger — `src/services/logger.service.ts`

Every tool invocation is logged with:
- Tool name
- Input parameters
- Result (success/failure + data)
- Timestamp (UTC)
- Duration in milliseconds

Logs are written to stderr (visible in the terminal running the server) and stored in memory for retrieval.

---

## Data Flow: A Real Query

Here's what happens when someone asks "How much revenue are we losing to churn?":

```
1. LLM client calls → tools/call { name: "calculate_revenue_leak", arguments: {} }

2. mcpServer.ts receives the JSON-RPC call
   → delegates to executeTool("calculate_revenue_leak", {})

3. toolRouter.ts:
   → lazy-loads calculateRevenueLeak from registry
   → starts timer
   → calls tool.execute({})

4. calculateRevenueLeak.ts:
   → validates input with Zod (empty object, fine)
   → calls customerio.service.getCustomers()

5. customerio.service.ts:
   → POST to api-eu.customer.io/v1/customers (search: email exists)
   → gets back 15 user identifiers
   → hydrates each user: GET beta-api-eu.customer.io/v1/customers/{id}/attributes
   → normalizes string attributes to numbers (subscription_value: "499" → 499)
   → returns 15 full CustomerIOUser objects

6. calculateRevenueLeak.ts:
   → imports isChurned() and safeSubscriptionValue() from semantic layer
   → filters users where daysSince(last_active_at) > 90 AND <= 180
   → sums subscription_value for those users
   → returns { total_lost_revenue: 726, churned_user_count: 4, ... }

7. toolRouter.ts:
   → wraps result in ToolResult { success: true, data: ..., meta: { durationMs } }
   → logs invocation via Logger

8. mcpServer.ts:
   → serializes result to JSON string
   → returns MCP response: { content: [{ type: "text", text: "..." }] }

9. LLM client receives structured data
   → generates natural-language response for the user
```

---

## Use Cases

### For the CMO

**"Who churned last quarter and how much did we lose?"**
→ `get_churned_users` returns the list + total lost subscription value
→ `calculate_revenue_leak` gives the dollar figure

**"What's different about our active vs churned users?"**
→ `compare_active_vs_churned_attributes` with `["plan", "region", "company_size"]`
→ Shows which attributes correlate with retention vs churn

**"How are our campaigns performing?"**
→ `get_campaigns` lists them
→ `get_campaign_metrics` gives delivery and engagement numbers per campaign

### For Marketing Leads

**"Find me all enterprise users who are at risk of churning"**
→ `get_users_by_attribute` with `plan=enterprise`
→ Filter results where 30 < days_since_active <= 90

**"What does our plan distribution look like?"**
→ `get_attribute_distribution` with `attribute=plan`
→ Returns value counts and percentages for each plan tier

**"Look up a specific customer by email"**
→ `get_user_by_email` with the email address
→ Returns full profile with all attributes and activity timestamps

---

## Scoping Cross-Reference

### Scoping Doc (SOW) vs What's Built

| SOW Requirement | Status | How |
|---|---|---|
| Natural Language MVP — MCP server enabling NL queries against live Customer.io | **DONE** | `mcpServer.ts` + 14 tools + stdio transport |
| Churn & Monetisation Discovery — surface churned user attributes, revenue leaks | **DONE** | `get_churned_users`, `calculate_revenue_leak`, `compare_active_vs_churned_attributes` |
| Self-Serve Analysis — CMO/marketing can query without technical help | **DONE** | Connect to Claude Desktop or Cursor and ask questions in plain English |
| Read-only — no write access to any system | **DONE** | HTTP client blocks all non-GET methods except whitelisted search POST |
| Customer.io only — no BigQuery, Stripe, Segment, Amplitude | **DONE** | Single service: `customerio.service.ts` |
| No automated campaign triggers or audience modifications | **DONE** | No write endpoints implemented |
| Hosted web application | **PHASE 2** | Currently stdio-based; web UI is a future deliverable |

### Sprint 1 Build Pack Checklist

| # | Item | Status | Location |
|---|---|---|---|
| 1 | Tool architecture (14 tools, 3 categories) | **DONE** | `src/tools/category-{a,b,c}/` |
| 2 | Tool registry doc | **DONE** | MCP resource `customerio://tool-registry` |
| 3 | Semantic layer doc | **DONE** | `src/semantic/definitions.ts` + MCP resource `customerio://semantic-layer` |
| 4 | System prompt | **DONE** | MCP prompt `system` in `mcpServer.ts` |
| 5 | Meta prompt for Cursor | **N/A** | Was the instruction to build this |
| 6 | Build guidelines | **DONE** | Read-only enforcement, Zod validation, structured JSON, invocation logging |
| 7 | Testing checklist | **DONE** | `scripts/test-tools.ts` — 14/14 passing against live API |
| 8 | Deployment checklist | **DONE** | `Dockerfile`, README instructions for Cursor/Claude Desktop/Docker |

### What's Ahead (Phases 2 & 3, from Scoping Doc)

| Phase | What | Status |
|---|---|---|
| Phase 2: Command Centre | Custom web-chat UI, broader data integrations (BigQuery), read-write actions, team memory | **NOT STARTED** — separate engagement |
| Phase 3: Proactive Agents | Autonomous agents, self-learning playbooks, role-based fleets | **NOT STARTED** — separate engagement |

### Lazy Loading (from Scoping Doc, Phase 2 mention)

The scoping document mentions "Lazy-Loading Tool Gateway" as a Phase 2 feature, but we implemented it in Phase 1 because the Sprint 1 spec required it:

> "Only 3–5 tools should be injected into Claude per request (lazy loading logic)."

This is handled by `selectToolsForIntent()` in `toolRouter.ts` and the dynamic `import()` pattern in `registry.ts`.

---

## Security Model

```
                    ALLOWED              BLOCKED
                    ───────              ───────
HTTP Methods:       GET                  PUT, PATCH, DELETE
                    POST /customers      POST /anything-else
                    (search only)

API Keys:           App API Key          Track API Key is NOT
                    (read-only by        used by the server
                    Customer.io design)  (only by seed script)

Input:              Zod-validated        Malformed input
                    schemas              rejected before
                                         API call

Output:             Structured JSON      Raw errors are caught
                    { success, data,     and wrapped in
                      meta }             { success: false }
```

---

## Extending

**To add a new tool:**
1. Create a new file in the appropriate `src/tools/category-{a,b,c}/` directory
2. Export a `ToolDefinition` object with name, description, category, inputSchema, execute
3. Add a lazy loader entry in `src/tools/registry.ts`
4. Register the tool in `src/mcpServer.ts`
5. Add a test case in `scripts/test-tools.ts`

**To change a business definition:**
Edit the constant in `src/semantic/definitions.ts`. All tools that use that definition will automatically pick up the change.

**To add a new data source (Phase 2+):**
Create a new service in `src/services/`, add new tool categories, and register them following the same pattern.
