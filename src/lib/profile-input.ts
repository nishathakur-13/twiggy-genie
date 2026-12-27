import { z } from "zod";
import { CITIES, findCity } from "./cities";
import { normalizeAllergen } from "./guardrails/rules";

export const profileInput = z.object({
  diet: z.enum(["veg", "jain", "eggetarian", "nonveg"]),
  allergens: z.array(z.string().max(40)).max(20).default([]),
  city: z.string().max(40),
  address: z.string().trim().min(3).max(200),
  budget: z.number().int().positive().max(100000).default(500),
});

/** Database values for a validated profile, or null for an unsupported city. */
export function toProfileValues(input: z.infer<typeof profileInput>) {
  const city = findCity(input.city);
  if (!city) return null;
  return {
    diet: input.diet,
    budget: input.budget,
    address: input.address,
    allergens: input.allergens.map(normalizeAllergen).filter(Boolean),
    city,
    ...CITIES[city], // the city centre is used as the delivery point
  };
}
