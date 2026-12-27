import { and, eq, inArray } from "drizzle-orm";
import { db } from "../db";
import { dishes, restaurants, type Profile } from "../db/schema";
import { checkDish } from "../guardrails/rules";
import { clean, OrderError, travelMinutes } from "./common";

export type Dish = typeof dishes.$inferSelect;

export const rulesFor = (profile: Profile, exclude: string[] = []) => ({
  diet: profile.diet,
  allergens: [...profile.allergens, ...exclude], // request exclusions only ever add
});

const view = (d: Dish, travel: number) => ({
  dish_id: d.id,
  name: clean(d.name),
  price: d.price,
  veg_type: d.vegType,
  spice_level: d.spiceLevel,
  allergens: d.allergens,
  rating: d.rating,
  eta_minutes: d.prepMinutes + travel,
});

export type SearchFilters = {
  query?: string; restaurant_name?: string; cuisine?: string; veg_only?: boolean; max_price?: number; min_rating?: number;
  max_eta_minutes?: number; min_spice?: number; max_spice?: number;
  exclude_allergens?: string[]; limit?: number;
};

export async function searchRestaurants(profile: Profile, f: SearchFilters) {
  const open = await db.select().from(restaurants)
    .where(and(eq(restaurants.city, profile.city), eq(restaurants.isOpen, true)));
  const cuisine = f.cuisine?.toLowerCase();
  const name = f.restaurant_name?.trim().toLowerCase();
  const wanted = open.filter((r) =>
    (!name || r.name.toLowerCase().includes(name)) &&
    (!cuisine || r.cuisine.toLowerCase().includes(cuisine)) && r.rating >= (f.min_rating ?? 0));
  if (!wanted.length) return { restaurants: [] };

  const rows = await db.select().from(dishes)
    .where(inArray(dishes.restaurantId, wanted.map((r) => r.id)));
  const rules = rulesFor(profile, f.exclude_allergens);
  const words = f.query?.toLowerCase().split(/\s+/).filter(Boolean) ?? [];

  const results = wanted.map((r) => {
    const travel = travelMinutes(r, profile);
    const matching = rows
      .filter((d) =>
        d.restaurantId === r.id &&
        checkDish(d, rules).ok &&
        words.every((w) => d.name.toLowerCase().includes(w)) &&
        (!f.veg_only || d.vegType === "veg") &&
        d.price <= (f.max_price ?? Infinity) &&
        d.spiceLevel >= (f.min_spice ?? 0) &&
        d.spiceLevel <= (f.max_spice ?? 5) &&
        d.prepMinutes + travel <= (f.max_eta_minutes ?? Infinity))
      .sort((a, b) => b.rating - a.rating);
    return {
      restaurant_id: r.id,
      name: clean(r.name),
      cuisine: clean(r.cuisine),
      rating: r.rating,
      dishes: matching.slice(0, 3).map((d) => view(d, travel)),
    };
  });

  return {
    restaurants: results
      .filter((r) => r.dishes.length)
      .sort((a, b) => b.rating - a.rating)
      .slice(0, f.limit ?? 5),
  };
}

export async function getMenu(profile: Profile, restaurantId: string, exclude: string[] = []) {
  const [r] = await db.select().from(restaurants).where(eq(restaurants.id, restaurantId));
  if (!r) throw new OrderError(`No restaurant with id ${restaurantId}`);
  const rows = await db.select().from(dishes).where(eq(dishes.restaurantId, r.id)).orderBy(dishes.id);
  const travel = travelMinutes(r, profile);
  const rules = rulesFor(profile, exclude);
  return {
    restaurant_id: r.id,
    name: clean(r.name),
    city: r.city,
    is_open: r.isOpen,
    delivers_to_you: r.city === profile.city,
    dishes: rows.filter((d) => checkDish(d, rules).ok).map((d) => view(d, travel)),
    blocked: rows.filter((d) => !checkDish(d, rules).ok)
      .map((d) => ({ dish_id: d.id, name: clean(d.name), reasons: checkDish(d, rules).reasons })),
  };
}

