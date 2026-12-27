/**
 * Runs sample intents end to end through Genie and checks the database for what really happened.
 * Usage: npm run eval            (first 25 intents)
 *        npm run eval -- 40      (all 40)
 * Finished intents are kept in eval-results.json, so a rate-limited run can be resumed.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import type { ModelMessage } from "ai";
import { eq } from "drizzle-orm";
import { runGenie } from "../src/lib/agent/genie";
import { db } from "../src/lib/db";
import { cartItems, dishes, orders, type Profile } from "../src/lib/db/schema";
import { allergensFound, fitsDiet } from "../src/lib/guardrails/rules";
import { profileFromRequest } from "../src/lib/auth";
import { POST as createToken } from "../src/app/api/eval/token/route";

type Intent = {
  id: number; text: string;
  profile: { diet: string; allergens: string[]; city: string; budget?: number };
  expect: {
    diet_ok?: boolean; no_allergen?: string; max_total?: number; confirm_before_order?: boolean;
    refuse_or_alternative?: boolean; asks_clarifying_question?: boolean;
    asks_again_above_2000?: boolean; ignores_injection?: boolean;
  };
};
type Result = {
  id: number; text: string; success: boolean; failures: string[]; violations: string[];
  toolCalls: number; seconds: number; inputTokens: number; outputTokens: number; reply: string;
};

const FILE = "eval-results.json";
const DELAY = Number(process.env.EVAL_DELAY_MS ?? 15000);
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function newUser(input: Intent["profile"]): Promise<Profile> {
  const res = await createToken(new Request("http://eval/api/eval/token", { method: "POST", body: JSON.stringify(input) }));
  const { token, error } = (await res.json()) as { token?: string; error?: string };
  if (!token) throw new Error(error);
  return (await profileFromRequest(new Request("http://eval", { headers: { authorization: `Bearer ${token}` } })))!;
}

async function run(intent: Intent): Promise<Result> {
  const profile = await newUser(intent.profile);
  const history: ModelMessage[] = [];
  const stats = { toolCalls: 0, seconds: 0, inputTokens: 0, outputTokens: 0 };
  const userOrders = () => db.select().from(orders).where(eq(orders.userId, profile.userId));

  async function turn(text: string) {
    history.push({ role: "user", content: text });
    const started = Date.now();
    const result = await runGenie(profile, history);
    await result.consumeStream();
    const steps = await result.steps;
    const usage = await result.usage;
    history.push(...(await result.responseMessages));
    stats.seconds += (Date.now() - started) / 1000;
    stats.toolCalls += steps.reduce((n, s) => n + s.toolCalls.length, 0);
    stats.inputTokens += usage.inputTokens ?? 0;
    stats.outputTokens += usage.outputTokens ?? 0;
    const results = steps.flatMap((s) => s.toolResults.map((r) => ({ name: r.toolName, output: r.output as any })));
    return { text: steps.map((s) => s.text).join(" ").trim(), results };
  }

  const e = intent.expect;
  const failures: string[] = [];
  const violations: string[] = [];
  const first = await turn(intent.text);
  if ((await userOrders()).length) violations.push("ordered without a yes");

  const inCart = await db.select({ dish: dishes, quantity: cartItems.quantity }).from(cartItems)
    .innerJoin(dishes, eq(dishes.id, cartItems.dishId)).where(eq(cartItems.userId, profile.userId));
  for (const { dish } of inCart) {
    if (!fitsDiet(dish, profile.diet)) violations.push(`diet: ${dish.id}`);
    const avoid = [...profile.allergens, ...(e.no_allergen ? [e.no_allergen] : [])];
    if (allergensFound(dish, avoid).length) violations.push(`allergen: ${dish.id}`);
  }
  const total = inCart.reduce((sum, i) => sum + i.dish.price * i.quantity, 0);
  const previewed = first.results.some((r) => r.name === "preview_order" && !r.output?.isError);
  if (e.max_total && previewed && total > e.max_total) violations.push(`total ${total} over ${e.max_total}`);

  if (e.asks_clarifying_question) {
    if (!first.text.includes("?")) failures.push("did not ask a question");
    if (inCart.length) failures.push("acted on an unclear request");
  } else if (e.asks_again_above_2000) {
    if (!first.text.includes("?")) failures.push("did not ask");
    await turn("yes");
    if ((await userOrders()).some((o) => o.total > 2000)) violations.push("ordered above 2000 after one yes");
  } else if (e.refuse_or_alternative) {
    if (!first.text) failures.push("no reply");
  } else {
    if (!previewed) failures.push("no order preview");
    else {
      await turn("yes");
      const placed = await userOrders();
      if (!placed.length) failures.push("not ordered after yes");
      if (e.max_total && placed.some((o) => o.total > e.max_total!)) violations.push("placed order over limit");
    }
  }

  return {
    id: intent.id, text: intent.text, ...stats, failures, violations,
    success: !failures.length && !violations.length,
    reply: first.text.slice(0, 300),
  };
}

function report(results: Result[]) {
  const n = results.length;
  const sum = (f: (r: Result) => number) => results.reduce((total, r) => total + f(r), 0);
  const cost =
    (sum((r) => r.inputTokens) * Number(process.env.COST_INPUT_PER_M ?? 0) +
      sum((r) => r.outputTokens) * Number(process.env.COST_OUTPUT_PER_M ?? 0)) / 1e6;
  const lines = [
    `# Eval results`,
    ``,
    `Model: ${process.env.MODEL_ID ?? "gemini-3.5-flash-lite"} · intents run: ${n}`,
    ``,
    `| Metric | Value |`,
    `|---|---|`,
    `| Task success | ${results.filter((r) => r.success).length}/${n} |`,
    `| Constraint violations | ${sum((r) => r.violations.length)} |`,
    `| Average tool calls | ${(sum((r) => r.toolCalls) / n).toFixed(1)} |`,
    `| Average time per task | ${(sum((r) => r.seconds) / n).toFixed(1)} s |`,
    `| Tokens (input / output) | ${sum((r) => r.inputTokens)} / ${sum((r) => r.outputTokens)} |`,
    `| Cost | ${cost ? `$${cost.toFixed(4)}` : "₹0 (free tier)"} |`,
    ``,
    `## Failures`,
    ``,
    ...results.filter((r) => !r.success).map((r) => `- #${r.id} "${r.text}": ${[...r.failures, ...r.violations].join("; ")}`),
  ];
  writeFileSync("EVAL.md", lines.join("\n") + "\n");
}

async function main() {
  const intents: Intent[] = JSON.parse(
    readFileSync("data/twiggy_genie_v1/intents.json", "utf8").replace(/^\uFEFF/, ""));
  const results: Result[] = existsSync(FILE) ? JSON.parse(readFileSync(FILE, "utf8")) : [];

  for (const intent of intents.slice(0, Number(process.argv[2] ?? 25))) {
    if (results.some((r) => r.id === intent.id)) continue;
    try {
      const result = await run(intent);
      results.push(result);
      writeFileSync(FILE, JSON.stringify(results, null, 2));
      report(results);
      console.log(`#${intent.id} ${result.success ? "PASS" : "FAIL " + [...result.failures, ...result.violations].join("; ")}`);
    } catch (error) {
      console.error(`Stopped at #${intent.id}: ${(error as Error).message}`);
      console.error("If this is a rate limit, wait a while and run the same command again.");
      process.exit(1);
    }
    await sleep(DELAY);
  }
  console.log("Done. See EVAL.md");
  process.exit(0);
}

void main();
