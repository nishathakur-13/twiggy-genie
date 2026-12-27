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
const { createGroup, placeGroup, previewGroup, setGroupItem, viewGroup } = await import("./group");
const { placeOrder, addToCart, previewOrder } = await import("./orders");

const user = (n: number, extra: Partial<typeof s.profiles.$inferSelect> = {}) => ({
  userId: `00000000-0000-0000-0000-00000000000${n}`, diet: "nonveg" as const, allergens: [] as string[],
  city: "Pune", address: "x", lat: 18.52, lng: 73.85, budget: 500, ...extra,
});
const host = user(1);
const friend = user(2, { diet: "veg", allergens: ["peanut"] });
const stranger = user(3);

beforeAll(async () => {
  await pg.exec(execSync("npx drizzle-kit export --dialect postgresql --schema src/lib/db/schema.ts").toString());
  await db.insert(s.users).values([host, friend, stranger].map((u, i) => ({ id: u.userId, email: `p${i + 1}@x.com` })));
  await db.insert(s.profiles).values([host, friend, stranger]);
  const r = { city: "Pune", cuisine: "x", description: "", lat: 18.53, lng: 73.86, rating: 4, openHours: "-", priceBand: 2, isOpen: true };
  await db.insert(s.restaurants).values([{ ...r, id: "R1", name: "One" }, { ...r, id: "R2", name: "Two" }]);
  const d = { jainFriendly: false, spiceLevel: 1, allergens: [] as string[], prepMinutes: 10, rating: 4, vegType: "veg" as const };
  await db.insert(s.dishes).values([
    { ...d, id: "paneer", restaurantId: "R1", name: "Paneer", price: 200 },
    { ...d, id: "chicken", restaurantId: "R1", name: "Chicken", price: 300, vegType: "nonveg" },
    { ...d, id: "satay", restaurantId: "R1", name: "Satay", price: 100, allergens: ["peanut"] },
    { ...d, id: "feast", restaurantId: "R1", name: "Feast", price: 2500 },
    { ...d, id: "other", restaurantId: "R2", name: "Other", price: 100 },
  ]);
}, 60000);

describe("group orders", () => {
  it("checks each person's own rules, splits the bill and places once", async () => {
    const { code } = await createGroup(host, "R1");
    await setGroupItem(host, code, "chicken", 1);
    await expect(setGroupItem(friend, code, "chicken", 1)).rejects.toThrow("blocked");
    await expect(setGroupItem(friend, code, "satay", 1)).rejects.toThrow("peanut");
    await expect(setGroupItem(friend, code, "other", 1)).rejects.toThrow("not from this group");
    const view = await setGroupItem(friend, code, "paneer", 2);
    expect(view.people.map((p) => p.subtotal)).toEqual([300, 400]);
    expect(view.total).toBe(700);

    await expect(previewGroup(friend, code)).rejects.toThrow("Only the person");
    const old = await previewGroup(host, code);
    await setGroupItem(friend, code, "paneer", 1);
    await expect(placeGroup(host, code, old.confirmation_id)).rejects.toThrow("changed");

    const preview = await previewGroup(host, code);
    await expect(placeOrder(host, preview.confirmation_id)).rejects.toThrow();
    const placed = await placeGroup(host, code, preview.confirmation_id);
    expect(placed.total).toBe(500);
    expect((await viewGroup(friend, code)).order_id).toBe(placed.order_id);
    await expect(placeGroup(host, code, preview.confirmation_id)).rejects.toThrow("already");
    await expect(setGroupItem(friend, code, "paneer", 1)).rejects.toThrow("already");
  });

  it("asks twice above ₹2000 and rejects a normal cart's confirmation", async () => {
    const { code } = await createGroup(host, "R1");
    await setGroupItem(friend, code, "feast", 1);
    await addToCart(stranger, { dish_id: "paneer" });
    const other = await previewOrder(stranger);
    await expect(placeGroup(host, code, other.confirmation_id)).rejects.toThrow("invalid");
    const preview = await previewGroup(host, code);
    expect(preview.requires_high_value_confirmation).toBe(true);
    await expect(placeGroup(host, code, preview.confirmation_id)).rejects.toThrow("second time");
    expect((await placeGroup(host, code, preview.confirmation_id, true)).status).toBe("PLACED");
  });
});
