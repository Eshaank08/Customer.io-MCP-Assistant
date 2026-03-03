import type { ToolInvocationLog } from "../types/tool.js";

export class Logger {
  private static logs: ToolInvocationLog[] = [];

  static log(entry: ToolInvocationLog): void {
    Logger.logs.push(entry);
    const status = entry.result.success ? "OK" : "FAIL";
    process.stderr.write(
      `[${entry.timestamp}] TOOL=${entry.tool} STATUS=${status} DURATION=${entry.durationMs}ms\n`
    );
  }

  static getRecentLogs(count = 50): ToolInvocationLog[] {
    return Logger.logs.slice(-count);
  }

  static clear(): void {
    Logger.logs = [];
  }
}

export function withLogging<TInput, TOutput>(
  toolName: string,
  fn: (input: TInput) => Promise<TOutput>
): (input: TInput) => Promise<TOutput> {
  return async (input: TInput): Promise<TOutput> => {
    const start = Date.now();
    const timestamp = new Date().toISOString();

    try {
      const result = await fn(input);
      Logger.log({
        tool: toolName,
        input,
        result: result as ToolInvocationLog["result"],
        timestamp,
        durationMs: Date.now() - start,
      });
      return result;
    } catch (err) {
      const durationMs = Date.now() - start;
      Logger.log({
        tool: toolName,
        input,
        result: {
          success: false,
          data: { error: err instanceof Error ? err.message : String(err) },
          meta: {
            tool: toolName,
            executedAt: timestamp,
            durationMs,
            cached: false,
          },
        },
        timestamp,
        durationMs,
      });
      throw err;
    }
  };
}
