import { z } from "zod";
import { searchRestaurants } from "@/lib/services/catalog";
import { OrderError } from "@/lib/services/common";
import { withUser } from "@/lib/session";

const num = z.coerce.number().optional();
const query = z.object({
  query: z.string().optional(),
  restaurant_name: z.string().optional(),
  cuisine: z.string().optional(),
  veg_only: z.enum(["true", "false"]).transform((v) => v === "true").optional(),
  max_price: num, min_rating: num, max_eta_minutes: num, min_spice: num, max_spice: num,
  limit: z.coerce.number().int().min(1).max(50).optional(),
});

export async function GET(req: Request) {
  return withUser(req, (profile) => {
    const parsed = query.safeParse(Object.fromEntries(new URL(req.url).searchParams));
    if (!parsed.success) throw new OrderError("Invalid filters.");
    return searchRestaurants(profile, parsed.data);
  });
}
