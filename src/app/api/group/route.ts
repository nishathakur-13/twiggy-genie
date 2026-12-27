import { z } from "zod";
import { OrderError } from "@/lib/services/common";
import { createGroup } from "@/lib/services/group";
import { withUser } from "@/lib/session";

export async function POST(req: Request) {
  return withUser(req, async (profile) => {
    const parsed = z.object({ restaurant_id: z.string() }).safeParse(await req.json().catch(() => null));
    if (!parsed.success) throw new OrderError("Choose a restaurant.");
    return createGroup(profile, parsed.data.restaurant_id);
  });
}
