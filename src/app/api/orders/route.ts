import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { orders } from "@/lib/db/schema";
import { OrderError } from "@/lib/services/common";
import { placeOrder, statusOf } from "@/lib/services/orders";
import { withUser } from "@/lib/session";

const body = z.object({ confirmation_id: z.string(), confirm_high_value: z.boolean().optional() });

export async function GET(req: Request) {
  return withUser(req, async (profile) => {
    const rows = await db.select().from(orders).where(eq(orders.userId, profile.userId))
      .orderBy(desc(orders.placedAt)).limit(20);
    return { orders: rows.map((o) => ({ order_id: o.id, status: statusOf(o), total: o.total, items: o.items })) };
  });
}

export async function POST(req: Request) {
  return withUser(req, async (profile) => {
    const parsed = body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) throw new OrderError("confirmation_id is required.");
    return placeOrder(profile, parsed.data.confirmation_id, parsed.data.confirm_high_value);
  });
}
