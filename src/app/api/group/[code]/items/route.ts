import { z } from "zod";
import { OrderError } from "@/lib/services/common";
import { setGroupItem } from "@/lib/services/group";
import { withUser } from "@/lib/session";

type Context = { params: Promise<{ code: string }> };
const body = z.object({ dish_id: z.string(), quantity: z.number().int().min(0).max(20) });

export async function POST(req: Request, { params }: Context) {
  return withUser(req, async (profile) => {
    const parsed = body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) throw new OrderError("Invalid change.");
    return setGroupItem(profile, (await params).code, parsed.data.dish_id, parsed.data.quantity);
  });
}
