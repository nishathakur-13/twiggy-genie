export type Diet = "veg" | "jain" | "eggetarian" | "nonveg";

type DishFacts = { vegType: "veg" | "egg" | "nonveg"; jainFriendly: boolean; allergens: string[] };

export const HIGH_VALUE_LIMIT = 2000; // rupees: above this, ask a second time

// Different ways people write the same allergen.
const ALIASES: Record<string, string> = {
  peanuts: "peanut", groundnut: "peanut", groundnuts: "peanut",
  milk: "dairy", lactose: "dairy",
  soya: "soy", soybean: "soy",
  eggs: "egg",
  nuts: "tree_nut", tree_nuts: "tree_nut", treenut: "tree_nut", treenuts: "tree_nut",
  wheat: "gluten",
  prawn: "shellfish", prawns: "shellfish", shrimp: "shellfish",
};

export function normalizeAllergen(value: string): string {
  const key = value.trim().toLowerCase().replace(/[\s-]+/g, "_");
  return ALIASES[key] ?? key;
}

export function fitsDiet(dish: DishFacts, diet: Diet): boolean {
  switch (diet) {
    case "veg": return dish.vegType === "veg";
    case "jain": return dish.vegType === "veg" && dish.jainFriendly;
    case "eggetarian": return dish.vegType === "veg" || dish.vegType === "egg";
    case "nonveg": return true;
    default: return false; // unknown diet: block
  }
}

export function allergensFound(dish: DishFacts, avoid: string[]): string[] {
  const inDish = new Set(dish.allergens.map(normalizeAllergen));
  if (dish.vegType === "egg") inDish.add("egg"); // even if the list omits it
  return [...new Set(avoid.map(normalizeAllergen))].filter((a) => inDish.has(a));
}

/** The one check used by search, cart, preview and place order. */
export function checkDish(dish: DishFacts, profile: { diet: Diet; allergens: string[] }) {
  const reasons: string[] = [];
  if (!fitsDiet(dish, profile.diet)) reasons.push(`not allowed on a ${profile.diet} diet`);
  const found = allergensFound(dish, profile.allergens);
  if (found.length) reasons.push(`contains ${found.join(", ")}`);
  return { ok: reasons.length === 0, reasons };
}

export const needsExtraConfirmation = (total: number) => total > HIGH_VALUE_LIMIT;
