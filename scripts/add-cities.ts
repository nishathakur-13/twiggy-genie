// The contest dataset covers six cities. This adds demo data for every other city in
// src/lib/cities.ts by copying the Bengaluru restaurants around that city's centre.
// The original rows are not changed, and it is safe to run again.
import { eq, inArray } from "drizzle-orm";
import { CITIES } from "../src/lib/cities";
import { db } from "../src/lib/db";
import { dishes, restaurants } from "../src/lib/db/schema";

const DATASET = ["Bengaluru", "Mumbai", "Delhi", "Hyderabad", "Chennai", "Pune"];

async function main() {
  const from = CITIES.Bengaluru;
  const source = await db.select().from(restaurants).where(eq(restaurants.city, "Bengaluru"));
  if (!source.length) throw new Error("No Bengaluru restaurants found. Run the seed script first.");
  const menu = await db.select().from(dishes).where(inArray(dishes.restaurantId, source.map((r) => r.id)));
  const added = Object.keys(CITIES).filter((c) => !DATASET.includes(c));

  for (const [index, city] of added.entries()) {
    const to = CITIES[city];
    const code = city === "Dehradun" ? "DDN" : city.toUpperCase().replace(/[^A-Z]/g, "");

    await db.insert(restaurants).values(source.map((r) => ({
      ...r,
      id: `${code}-${r.id}`,
      city,
      lat: r.lat - from.lat + to.lat,
      lng: r.lng - from.lng + to.lng,
    }))).onConflictDoNothing();

    for (let i = 0; i < menu.length; i += 500) {
      await db.insert(dishes).values(menu.slice(i, i + 500).map((d) => ({
        ...d,
        id: `${code}-${d.id}`,
        restaurantId: `${code}-${d.restaurantId}`,
      }))).onConflictDoNothing();
    }
    console.log(`${index + 1}/${added.length} ${city} ready`);
  }
  console.log(`Done: ${added.length} cities added`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
