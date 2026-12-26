import { readFileSync } from "node:fs";
import { count } from "drizzle-orm";
import { db } from "../src/lib/db";
import { dishes, restaurants } from "../src/lib/db/schema";

const read = (file: string) =>
  JSON.parse(readFileSync(`data/twiggy_genie_v1/${file}`, "utf8").replace(/^\uFEFF/, ""));

const toList = (v: unknown): string[] =>
  (Array.isArray(v) ? v : String(v ?? "").split(";"))
    .map((a) => String(a).trim().toLowerCase())
    .filter(Boolean);

const toBool = (v: unknown) => String(v).toLowerCase() === "true";

async function main() {
  const restaurantRows = read("restaurants.json").map((r: any) => ({
    id: r.id,
    name: r.name,
    city: r.city,
    cuisine: Array.isArray(r.cuisine) ? r.cuisine.join(", ") : r.cuisine,
    description: r.description ?? "",
    lat: Number(r.lat),
    lng: Number(r.lng),
    rating: Number(r.rating),
    openHours: typeof r.open_hours === "string" ? r.open_hours : JSON.stringify(r.open_hours),
    isOpen: toBool(r.is_open),
    priceBand: Number(r.price_band),
  }));

  const dishRows = read("dishes.json").map((d: any) => ({
    id: d.id,
    restaurantId: d.restaurant_id,
    name: d.name,
    vegType: String(d.veg_type).toLowerCase() as "veg" | "egg" | "nonveg",
    jainFriendly: toBool(d.jain_friendly),
    spiceLevel: Number(d.spice_level),
    allergens: toList(d.allergens),
    price: Math.round(Number(d.price)),
    prepMinutes: Number(d.prep_minutes),
    rating: Number(d.rating),
  }));

  // Insert in chunks, and skip existing rows so the script is safe to run again.
  for (let i = 0; i < restaurantRows.length; i += 500) {
    await db.insert(restaurants).values(restaurantRows.slice(i, i + 500)).onConflictDoNothing();
  }
  for (let i = 0; i < dishRows.length; i += 500) {
    await db.insert(dishes).values(dishRows.slice(i, i + 500)).onConflictDoNothing();
  }

  const [r] = await db.select({ n: count() }).from(restaurants);
  const [d] = await db.select({ n: count() }).from(dishes);
  console.log(`Seeded: ${r.n} restaurants, ${d.n} dishes`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
