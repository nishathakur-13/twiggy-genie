import { z } from "zod";
import { OrderError } from "@/lib/services/common";
import { moveToLocation } from "@/lib/services/nearby";
import { withUser } from "@/lib/session";

const body = z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) });

export async function POST(req: Request) {
  return withUser(req, async (profile) => {
    const parsed = body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) throw new OrderError("Invalid location.");
    return moveToLocation(profile, parsed.data.lat, parsed.data.lng);
  });
}
