import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { loadAllTools } from "./tools/registry.js";
import { executeTool, selectToolsForIntent } from "./toolRouter.js";

export function createMcpServer(): McpServer {
  const server = new McpServer({
    name: "customerio-intelligence",
    version: "1.0.0",
  });

  registerTools(server);
  registerResources(server);
  registerPrompts(server);

  return server;
}

function registerTools(server: McpServer): void {
  server.tool(
    "get_user_by_email",
    "Look up a Customer.io user profile by email address",
    { email: z.string().email() },
    async ({ email }) => {
      const result = await executeTool("get_user_by_email", { email });
      return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }] };
    }
  );

  server.tool(
    "get_user_by_id",
    "Retrieve a Customer.io user profile by ID",
    { id: z.string().min(1) },
    async ({ id }) => {
      const result = await executeTool("get_user_by_id", { id });
      return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }] };
    }
  );

  server.tool(
    "get_users_by_segment",
    "Get all users in a Customer.io segment",
    { segment_id: z.number().int().positive() },
    async ({ segment_id }) => {
      const result = await executeTool("get_users_by_segment", { segment_id });
      return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }] };
    }
  );

  server.tool(
    "get_users_by_last_active_range",
    "Find users whose last activity falls within a date range (YYYY-MM-DD)",
    {
      start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    },
    async ({ start_date, end_date }) => {
      const result = await executeTool("get_users_by_last_active_range", {
        start_date,
        end_date,
      });
      return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }] };
    }
  );

  server.tool(
    "get_users_by_attribute",
    "Find users matching a specific attribute value",
    {
      attribute: z.string().min(1),
      value: z.union([z.string(), z.number(), z.boolean()]),
    },
    async ({ attribute, value }) => {
      const result = await executeTool("get_users_by_attribute", {
        attribute,
        value,
      });
      return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }] };
    }
  );

  server.tool(
    "get_campaigns",
    "List all campaigns, optionally filtering to active only",
    { active_only: z.boolean().optional().default(false) },
    async ({ active_only }) => {
      const result = await executeTool("get_campaigns", { active_only });
      return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }] };
    }
  );

  server.tool(
    "get_campaign_metrics",
    "Get delivery and engagement metrics for a campaign",
    { campaign_id: z.number().int().positive() },
    async ({ campaign_id }) => {
      const result = await executeTool("get_campaign_metrics", { campaign_id });
      return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }] };
    }
  );

  server.tool(
    "get_broadcasts",
    "List all broadcasts in Customer.io",
    {},
    async () => {
      const result = await executeTool("get_broadcasts", {});
      return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }] };
    }
  );

  server.tool(
    "get_message_performance",
    "Get per-message performance data for a campaign",
    { campaign_id: z.number().int().positive() },
    async ({ campaign_id }) => {
      const result = await executeTool("get_message_performance", {
        campaign_id,
      });
      return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }] };
    }
  );

  server.tool(
    "get_churned_users",
    "Identify users who churned (inactive > 90 days per semantic layer)",
    {},
    async () => {
      const result = await executeTool("get_churned_users", {});
      return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }] };
    }
  );

  server.tool(
    "get_active_users",
    "Identify active users (active within 30 days per semantic layer)",
    {},
    async () => {
      const result = await executeTool("get_active_users", {});
      return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }] };
    }
  );

  server.tool(
    "compare_active_vs_churned_attributes",
    "Compare attribute distributions between active and churned cohorts",
    { attributes: z.array(z.string()).min(1) },
    async ({ attributes }) => {
      const result = await executeTool(
        "compare_active_vs_churned_attributes",
        { attributes }
      );
      return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }] };
    }
  );

  server.tool(
    "calculate_revenue_leak",
    "Calculate revenue lost to churn (default 90-day window)",
    { period_days: z.number().int().positive().optional() },
    async ({ period_days }) => {
      const result = await executeTool("calculate_revenue_leak", {
        period_days,
      });
      return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }] };
    }
  );

  server.tool(
    "get_attribute_distribution",
    "Analyze the value distribution of a specific attribute across all users",
    { attribute: z.string().min(1) },
    async ({ attribute }) => {
      const result = await executeTool("get_attribute_distribution", {
        attribute,
      });
      return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }] };
    }
  );

  server.tool(
    "select_tools_for_intent",
    "Given a natural-language query, return the 3-5 most relevant tool names (lazy loading helper)",
    { query: z.string().min(1) },
    async ({ query }) => {
      const toolNames = selectToolsForIntent(query);
      const tools = await Promise.all(
        toolNames.map(async (name) => {
          const { loadTool } = await import("./tools/registry.js");
          const tool = await loadTool(name);
          return { name: tool.name, description: tool.description, category: tool.category };
        })
      );
      return {
        content: [{ type: "text" as const, text: JSON.stringify({ selected_tools: tools }, null, 2) }],
      };
    }
  );
}

function registerPrompts(server: McpServer): void {
  server.prompt(
    "system",
    "System prompt for the Customer.io Data Intelligence Assistant",
    () => ({
      messages: [
        {
          role: "user" as const,
          content: {
            type: "text" as const,
            text: [
              "You are a Customer.io Data Intelligence Assistant.",
              "",
              "RULES:",
              "- You have access only to read-only tools. You cannot modify campaigns, users, segments, or any system data.",
              "- You must always use available tools instead of guessing.",
              "- You must follow the semantic layer definitions exactly:",
              "    Churned User: last_active_at > 90 days",
              "    Active User: last_active_at <= 30 days",
              "    At-Risk User: 30 days < last_active_at <= 90 days",
              "    MRR: Sum of subscription_value for active users",
              "    Revenue Leak: Subscription value of churned users in last 90 days",
              "    Qualified Lead: lead_score >= 70",
              "- If subscription_value is missing, treat as 0.",
              "- All dates must be handled in UTC.",
              "- Never infer revenue unless the attribute exists.",
              "- If data is unavailable, clearly state limitations.",
              "- Never fabricate metrics.",
              "- Always return structured explanations with bullet summaries.",
            ].join("\n"),
          },
        },
      ],
    })
  );
}

function registerResources(server: McpServer): void {
  server.resource(
    "semantic-layer",
    "customerio://semantic-layer",
    async () => {
      const { SEMANTIC } = await import("./semantic/definitions.js");
      return {
        contents: [
          {
            uri: "customerio://semantic-layer",
            mimeType: "application/json",
            text: JSON.stringify(
              {
                definitions: {
                  churned_user: `last_active_at > ${SEMANTIC.CHURNED_DAYS} days`,
                  active_user: `last_active_at <= ${SEMANTIC.ACTIVE_DAYS} days`,
                  at_risk_user: `${SEMANTIC.AT_RISK_MIN_DAYS} < last_active_at <= ${SEMANTIC.AT_RISK_MAX_DAYS} days`,
                  qualified_lead: `lead_score >= ${SEMANTIC.QUALIFIED_LEAD_SCORE}`,
                  mrr: "Sum of subscription_value for active users",
                  revenue_leak: `Subscription value of churned users in last ${SEMANTIC.REVENUE_LEAK_WINDOW_DAYS} days`,
                },
                rules: [
                  "If subscription_value missing, treat as 0",
                  "All dates handled in UTC",
                  "Never infer revenue unless attribute exists",
                ],
              },
              null,
              2
            ),
          },
        ],
      };
    }
  );

  server.resource(
    "tool-registry",
    "customerio://tool-registry",
    async () => {
      const tools = await loadAllTools();
      const registry = tools.map((t) => ({
        name: t.name,
        description: t.description,
        category: t.category,
      }));
      return {
        contents: [
          {
            uri: "customerio://tool-registry",
            mimeType: "application/json",
            text: JSON.stringify({ tools: registry }, null, 2),
          },
        ],
      };
    }
  );
}
