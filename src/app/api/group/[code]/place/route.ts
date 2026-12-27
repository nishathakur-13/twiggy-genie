import { z } from "zod";
import { OrderError } from "@/lib/services/common";
import { placeGroup } from "@/lib/services/group";
import { withUser } from "@/lib/session";

type Context = { params: Promise<{ code: string }> };
const body = z.object({ confirmation_id: z.string(), confirm_high_value: z.boolean().optional() });

export async function POST(req: Request, { params }: Context) {
  return withUser(req, async (profile) => {
    const parsed = body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) throw new OrderError("Review the order first.");
    const { confirmation_id, confirm_high_value } = parsed.data;
    return placeGroup(profile, (await params).code, confirmation_id, confirm_high_value);
  });
}
