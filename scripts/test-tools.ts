import "dotenv/config";

const SERVER_CMD = "node";
const SERVER_ARGS = ["dist/index.js"];
const CWD = process.cwd();

import { spawn } from "child_process";

interface JsonRpcRequest {
  jsonrpc: "2.0";
  id: number;
  method: string;
  params: Record<string, unknown>;
}

interface TestCase {
  name: string;
  toolName: string;
  args: Record<string, unknown>;
  validate: (data: unknown) => string | null;
}

const TESTS: TestCase[] = [
  {
    name: "get_user_by_email — known user",
    toolName: "get_user_by_email",
    args: { email: "alice@acmecorp.com" },
    validate: (d: unknown) => {
      const r = d as { success: boolean };
      return r.success ? null : "expected success";
    },
  },
  {
    name: "get_user_by_id — known user",
    toolName: "get_user_by_id",
    args: { id: "user_001" },
    validate: (d: unknown) => {
      const r = d as { success: boolean };
      return r.success ? null : "expected success";
    },
  },
  {
    name: "get_users_by_segment — segment 1 (may be empty)",
    toolName: "get_users_by_segment",
    args: { segment_id: 1 },
    validate: (d: unknown) => {
      const r = d as { success: boolean };
      return r.success ? null : "expected success";
    },
  },
  {
    name: "get_users_by_last_active_range — last 30 days",
    toolName: "get_users_by_last_active_range",
    args: {
      start_date: new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10),
      end_date: new Date().toISOString().slice(0, 10),
    },
    validate: (d: unknown) => {
      const r = d as { success: boolean };
      return r.success ? null : "expected success";
    },
  },
  {
    name: "get_users_by_attribute — plan=enterprise",
    toolName: "get_users_by_attribute",
    args: { attribute: "plan", value: "enterprise" },
    validate: (d: unknown) => {
      const r = d as { success: boolean };
      return r.success ? null : "expected success";
    },
  },
  {
    name: "get_campaigns — list all",
    toolName: "get_campaigns",
    args: { active_only: false },
    validate: (d: unknown) => {
      const r = d as { success: boolean };
      return r.success ? null : "expected success";
    },
  },
  {
    name: "get_broadcasts — list all",
    toolName: "get_broadcasts",
    args: {},
    validate: (d: unknown) => {
      const r = d as { success: boolean };
      return r.success ? null : "expected success";
    },
  },
  {
    name: "get_churned_users — semantic: >90 days",
    toolName: "get_churned_users",
    args: {},
    validate: (d: unknown) => {
      const r = d as { success: boolean; data: { threshold_days: number } };
      if (!r.success) return "expected success";
      if (r.data.threshold_days !== 90) return "threshold should be 90";
      return null;
    },
  },
  {
    name: "get_active_users — semantic: <=30 days",
    toolName: "get_active_users",
    args: {},
    validate: (d: unknown) => {
      const r = d as { success: boolean; data: { threshold_days: number } };
      if (!r.success) return "expected success";
      if (r.data.threshold_days !== 30) return "threshold should be 30";
      return null;
    },
  },
  {
    name: "compare_active_vs_churned_attributes — plan",
    toolName: "compare_active_vs_churned_attributes",
    args: { attributes: ["plan", "region"] },
    validate: (d: unknown) => {
      const r = d as { success: boolean; data: { comparisons: unknown[] } };
      if (!r.success) return "expected success";
      if (r.data.comparisons.length !== 2) return "expected 2 comparisons";
      return null;
    },
  },
  {
    name: "calculate_revenue_leak — default 90-day window",
    toolName: "calculate_revenue_leak",
    args: {},
    validate: (d: unknown) => {
      const r = d as { success: boolean; data: { period_days: number; total_lost_revenue: number } };
      if (!r.success) return "expected success";
      if (typeof r.data.total_lost_revenue !== "number") return "expected numeric revenue";
      return null;
    },
  },
  {
    name: "get_attribute_distribution — plan",
    toolName: "get_attribute_distribution",
    args: { attribute: "plan" },
    validate: (d: unknown) => {
      const r = d as { success: boolean; data: { distribution: { values: unknown[] } } };
      if (!r.success) return "expected success";
      if (!r.data.distribution.values.length) return "expected distribution values";
      return null;
    },
  },
  {
    name: "select_tools_for_intent — churn query",
    toolName: "select_tools_for_intent",
    args: { query: "show me churned users and revenue leak" },
    validate: (d: unknown) => {
      const r = d as { selected_tools: { name: string }[] };
      if (!r.selected_tools?.length) return "expected tools selected";
      return null;
    },
  },
  {
    name: "get_user_by_email — invalid input (no @)",
    toolName: "get_user_by_email",
    args: { email: "not-an-email" },
    validate: (d: unknown) => {
      const r = d as { success?: boolean; isError?: boolean };
      if (r.success === false || r.isError) return null;
      return "expected validation failure";
    },
  },
];

async function runTests(): Promise<void> {
  console.log("=== Customer.io MCP Tool Testing Checklist ===\n");

  const child = spawn(SERVER_CMD, SERVER_ARGS, { cwd: CWD, stdio: ["pipe", "pipe", "pipe"] });

  let buffer = "";
  const responses = new Map<number, unknown>();

  child.stdout!.on("data", (chunk: Buffer) => {
    buffer += chunk.toString();
    const lines = buffer.split("\n");
    buffer = lines.pop()!;
    for (const line of lines) {
      if (!line.trim()) continue;
      try {
        const msg = JSON.parse(line);
        if (msg.id !== undefined) responses.set(msg.id, msg);
      } catch {}
    }
  });

  function send(msg: JsonRpcRequest): void {
    child.stdin!.write(JSON.stringify(msg) + "\n");
  }

  function waitForResponse(id: number, timeoutMs = 15000): Promise<unknown> {
    return new Promise((resolve, reject) => {
      const start = Date.now();
      const check = setInterval(() => {
        if (responses.has(id)) {
          clearInterval(check);
          resolve(responses.get(id));
        } else if (Date.now() - start > timeoutMs) {
          clearInterval(check);
          reject(new Error(`Timeout waiting for response id=${id}`));
        }
      }, 100);
    });
  }

  send({ jsonrpc: "2.0", id: 0, method: "initialize", params: { protocolVersion: "2024-11-05", capabilities: {}, clientInfo: { name: "test-runner", version: "1.0.0" } } });
  await waitForResponse(0);
  child.stdin!.write(JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) + "\n");

  let passed = 0;
  let failed = 0;

  for (let i = 0; i < TESTS.length; i++) {
    const test = TESTS[i];
    const id = i + 1;

    send({
      jsonrpc: "2.0",
      id,
      method: "tools/call",
      params: { name: test.toolName, arguments: test.args },
    });

    try {
      const raw = (await waitForResponse(id)) as { result?: { content?: { text: string }[]; isError?: boolean }; error?: { message: string } };

      if (raw.error) {
        const isExpectedFailure = test.name.includes("invalid input");
        if (isExpectedFailure) {
          console.log(`  PASS  ${test.name}`);
          passed++;
        } else {
          console.log(`  FAIL  ${test.name} — server error: ${raw.error.message}`);
          failed++;
        }
        continue;
      }

      const content = raw.result?.content?.[0];
      const isError = raw.result?.isError === true;
      const text = content?.text;
      let parsed: unknown;
      try { parsed = JSON.parse(text!); } catch { parsed = text; }
      if (isError) {
        parsed = { success: false, isError: true, message: text };
      }

      const err = test.validate(parsed);
      if (err) {
        console.log(`  FAIL  ${test.name} — ${err}`);
        failed++;
      } else {
        console.log(`  PASS  ${test.name}`);
        passed++;
      }
    } catch (e) {
      console.log(`  FAIL  ${test.name} — ${e}`);
      failed++;
    }
  }

  console.log(`\n=== Results: ${passed} passed, ${failed} failed out of ${TESTS.length} ===`);

  child.stdin!.end();
  child.kill();

  process.exit(failed > 0 ? 1 : 0);
}

runTests().catch((err) => {
  console.error("Test runner crashed:", err);
  process.exit(1);
});
