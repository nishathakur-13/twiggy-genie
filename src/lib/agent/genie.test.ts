import { execSync } from "node:child_process";
import { simulateReadableStream, type ModelMessage } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import { beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("../db", async () => {
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const schema = await import("../db/schema");
  const client = new PGlite();
  return { db: drizzle(client, { schema }), client };
});

// A scripted stand-in for the AI model: each entry is one tool call or a text reply.
type Step = [string, object | ((seen: string) => object)] | string;
let script: Step[] = [];

vi.mock("@ai-sdk/google", () => ({
  google: () => new MockLanguageModelV4({
    doStream: async ({ prompt }) => {
      const step = script.shift() ?? "done";
      const usage = {
        inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 },
        outputTokens: { total: 1, text: 1, reasoning: 0 },
      };
      const chunks: any[] = typeof step === "string"
        ? [{ type: "text-start", id: "t" }, { type: "text-delta", id: "t", delta: step }, { type: "text-end", id: "t" }]
        : [{
            type: "tool-call", toolCallId: `c${script.length}`, toolName: step[0],
            input: JSON.stringify(typeof step[1] === "function" ? step[1](JSON.stringify(prompt)) : step[1]),
          }];
      chunks.push({ type: "finish", finishReason: { unified: typeof step === "string" ? "stop" : "tool-calls", raw: "" }, usage });
      return { stream: simulateReadableStream({ chunks }) };
    },
  }),
}));

const { client: pg, db } = (await import("../db")) as any;
const s = await import("../db/schema");
const { runGenie } = await import("./genie");

const userId = "00000000-0000-0000-0000-000000000001";
const profile = { userId, diet: "veg" as const, allergens: [], city: "Pune", address: "x", lat: 18.52, lng: 73.85, budget: 500 };
const confirmationId = (seen: string) => ({ confirmation_id: [...seen.matchAll(/confirmation_id\W+([0-9a-f-]{36})/g)].at(-1)![1] });

beforeAll(async () => {
  await pg.exec(execSync("npx drizzle-kit export --dialect postgresql --schema src/lib/db/schema.ts").toString());
  await db.insert(s.users).values({ id: userId });
  await db.insert(s.profiles).values(profile);
  await db.insert(s.restaurants).values({ id: "R1", name: "Open", city: "Pune", cuisine: "North Indian", description: "-", lat: 18.53, lng: 73.86, rating: 4, openHours: "-", isOpen: true, priceBand: 2 });
  const d = { restaurantId: "R1", jainFriendly: false, spiceLevel: 3, prepMinutes: 15, rating: 4, vegType: "veg" as const };
  await db.insert(s.dishes).values([
    { ...d, id: "D1", name: "Paneer Biryani", price: 250, allergens: ["dairy"] },
    { ...d, id: "D2", name: "Peanut Rice", price: 200, allergens: ["peanut"] },
  ]);
}, 60000);

async function turn(history: ModelMessage[], text: string, steps: Step[]) {
  script = steps;
  history.push({ role: "user", content: text });
  const result = await runGenie(profile, history);
  await result.consumeStream();
  const results = (await result.steps).flatMap((x) => x.toolResults.map((r) => r.output as any));
  history.push(...(await result.responseMessages));
  return results;
}

describe("Genie agent on the MCP tools", () => {
  it("applies allergens said in chat, and orders only after yes", async () => {
    const history: ModelMessage[] = [];
    const first = await turn(history, "rice under 300, no peanuts", [
      ["add_to_cart", { dish_id: "D2" }],
      ["add_to_cart", { dish_id: "D1" }],
      ["preview_order", {}],
      ["place_order", confirmationId],
      "Shall I order?",
    ]);
    expect(first[0].isError).toBe(true);
    expect(first[0].content[0].text).toContain("peanut");
    expect(first.at(-1).content[0].text).toContain("wait for their reply");
    expect(await db.select().from(s.orders)).toHaveLength(0);

    const second = await turn(history, "yes", [["place_order", confirmationId], "Placed."]);
    expect(second[0].structuredContent.status).toBe("PLACED");
    expect(await db.select().from(s.orders)).toHaveLength(1);
  }, 30000);

  it("applies a spending limit said in chat", async () => {
    const results = await turn([], "biryani under 200", [["add_to_cart", { dish_id: "D1" }], ["preview_order", {}], "Too costly."]);
    expect(results[1].content[0].text).toContain("over your limit");
  }, 30000);
});
