import type { ToolDefinition, ToolResult } from "./types/tool.js";
import { CATEGORY_TOOLS, type ToolCategory } from "./types/tool.js";
import { loadTool, getAllToolNames } from "./tools/registry.js";
import { Logger } from "./services/logger.service.js";

const INTENT_KEYWORDS: Record<ToolCategory, string[]> = {
  "user-data": [
    "user",
    "email",
    "profile",
    "segment",
    "attribute",
    "customer",
    "lookup",
    "find",
    "who",
    "active range",
  ],
  engagement: [
    "campaign",
    "broadcast",
    "message",
    "open rate",
    "click",
    "metrics",
    "performance",
    "email performance",
    "delivery",
  ],
  intelligence: [
    "churn",
    "churned",
    "revenue",
    "leak",
    "active vs",
    "compare",
    "distribution",
    "insight",
    "at-risk",
    "mrr",
  ],
};

/**
 * Select 3–5 tools relevant to a natural-language query.
 * This is the lazy-loading layer: only the tools needed for a
 * given request are loaded into memory and surfaced to the LLM.
 */
export function selectToolsForIntent(query: string): string[] {
  const lower = query.toLowerCase();

  const scores = new Map<ToolCategory, number>();
  for (const [category, keywords] of Object.entries(INTENT_KEYWORDS)) {
    const score = keywords.reduce(
      (acc, kw) => acc + (lower.includes(kw) ? 1 : 0),
      0
    );
    scores.set(category as ToolCategory, score);
  }

  const ranked = Array.from(scores.entries()).sort((a, b) => b[1] - a[1]);
  const selected: string[] = [];

  for (const [category] of ranked) {
    if (selected.length >= 5) break;
    const tools = CATEGORY_TOOLS[category];
    for (const tool of tools) {
      if (selected.length >= 5) break;
      selected.push(tool);
    }
  }

  if (selected.length < 3) {
    const allNames = getAllToolNames();
    for (const name of allNames) {
      if (selected.length >= 3) break;
      if (!selected.includes(name)) selected.push(name);
    }
  }

  return selected;
}

export async function executeTool(
  toolName: string,
  input: unknown
): Promise<ToolResult> {
  const start = Date.now();
  const timestamp = new Date().toISOString();

  let tool: ToolDefinition;
  try {
    tool = await loadTool(toolName);
  } catch {
    const result: ToolResult = {
      success: false,
      data: { error: `Unknown tool: ${toolName}` },
      meta: {
        tool: toolName,
        executedAt: timestamp,
        durationMs: Date.now() - start,
        cached: false,
      },
    };
    Logger.log({ tool: toolName, input, result, timestamp, durationMs: 0 });
    return result;
  }

  try {
    const result = await tool.execute(input);
    const durationMs = Date.now() - start;
    Logger.log({ tool: toolName, input, result, timestamp, durationMs });
    return result;
  } catch (err) {
    const durationMs = Date.now() - start;
    const result: ToolResult = {
      success: false,
      data: {
        error: err instanceof Error ? err.message : String(err),
      },
      meta: {
        tool: toolName,
        executedAt: timestamp,
        durationMs,
        cached: false,
      },
    };
    Logger.log({ tool: toolName, input, result, timestamp, durationMs });
    return result;
  }
}
