import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { profiles } from "@/lib/db/schema";
import { profileInput, toProfileValues } from "@/lib/profile-input";
import { OrderError } from "@/lib/services/common";
import { withUser } from "@/lib/session";

export async function GET(req: Request) {
  return withUser(req, async (profile) => ({ profile }));
}

export async function PUT(req: Request) {
  return withUser(req, async (profile) => {
    const parsed = profileInput.safeParse(await req.json().catch(() => null));
    const values = parsed.success ? toProfileValues(parsed.data) : null;
    if (!values) throw new OrderError("Invalid profile.");
    const [saved] = await db.update(profiles).set(values).where(eq(profiles.userId, profile.userId)).returning();
    return { profile: saved };
  });
}
