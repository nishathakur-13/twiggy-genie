import { z } from "zod";
import { OrderError } from "@/lib/services/common";
import { addToCart, viewCart } from "@/lib/services/orders";
import { withUser } from "@/lib/session";

const body = z.object({
  dish_id: z.string(),
  quantity: z.number().int().min(0).max(50).optional(),
  mode: z.enum(["add", "set"]).optional(),
  replace_cart: z.boolean().optional(),
});

export async function GET(req: Request) {
  return withUser(req, viewCart);
}

export async function POST(req: Request) {
  return withUser(req, async (profile) => {
    const parsed = body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) throw new OrderError("Invalid cart change.");
    return addToCart(profile, parsed.data);
  });
}
