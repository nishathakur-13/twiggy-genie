import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { profiles, users } from "@/lib/db/schema";
import { profileInput, toProfileValues } from "@/lib/profile-input";
import { sessionCookie } from "@/lib/session";

const body = profileInput.extend({ email: z.email().max(200), password: z.string().min(8).max(72) });

export async function POST(req: Request) {
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "Enter a valid email, a password of 8+ characters and an address." }, { status: 400 });
  }
  const values = toProfileValues(parsed.data);
  if (!values) return Response.json({ error: "We do not deliver to that city." }, { status: 400 });

  const email = parsed.data.email.toLowerCase();
  const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.email, email));
  if (existing) return Response.json({ error: "That email is already registered." }, { status: 409 });

  const passwordHash = await bcrypt.hash(parsed.data.password, 10);
  const userId = await db.transaction(async (tx) => {
    const [user] = await tx.insert(users).values({ email, passwordHash }).returning({ id: users.id });
    await tx.insert(profiles).values({ userId: user.id, ...values });
    return user.id;
  });
  return Response.json({ ok: true }, { headers: { "Set-Cookie": await sessionCookie(userId) } });
}
