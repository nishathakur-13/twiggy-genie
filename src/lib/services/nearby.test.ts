import { execSync } from "node:child_process";
import { beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("../db", async () => {
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const schema = await import("../db/schema");
  const client = new PGlite();
  return { db: drizzle(client, { schema }), client };
});

const { client: pg, db } = (await import("../db")) as any;
const s = await import("../db/schema");
const { moveToLocation } = await import("./nearby");

const me = {
  userId: "00000000-0000-0000-0000-000000000001", diet: "veg" as const, allergens: [],
  city: "Pune", address: "x", lat: 18.52, lng: 73.85, budget: 500,
};

beforeAll(async () => {
  await pg.exec(execSync("npx drizzle-kit export --dialect postgresql --schema src/lib/db/schema.ts").toString());
  await db.insert(s.users).values({ id: me.userId });
  await db.insert(s.profiles).values(me);
  const r = { city: "Dehradun", cuisine: "x", description: "", rating: 4, openHours: "-", priceBand: 2, isOpen: true };
  await db.insert(s.restaurants).values([
    { ...r, id: "far", name: "Far", lat: 30.36, lng: 78.08 },
    { ...r, id: "near", name: "Near", lat: 30.317, lng: 78.033 },
    { ...r, id: "shut", name: "Shut", lat: 30.3165, lng: 78.0322, isOpen: false },
  ]);
}, 60000);

describe("near me", () => {
  it("moves the delivery point to the nearest city and sorts by distance", async () => {
    const result = await moveToLocation(me, 30.3165, 78.0322);
    expect(result.profile.city).toBe("Dehradun");
    expect(result.profile.lat).toBeCloseTo(30.3165);
    expect(result.restaurants.map((r) => r.restaurant_id)).toEqual(["near", "far"]);
  });

  it("refuses a place with no city nearby", async () => {
    await expect(moveToLocation(me, 0, 0)).rejects.toThrow("do not deliver");
  });
});
