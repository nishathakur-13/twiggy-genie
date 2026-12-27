import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { sessionCookie } from "@/lib/session";

const body = z.object({ email: z.string().max(200), password: z.string().max(72) });

export async function POST(req: Request) {
  const parsed = body.safeParse(await req.json().catch(() => null));
  const wrong = () => Response.json({ error: "Wrong email or password." }, { status: 401 });
  if (!parsed.success) return wrong();
  const [user] = await db.select().from(users).where(eq(users.email, parsed.data.email.toLowerCase()));
  if (!user?.passwordHash || !(await bcrypt.compare(parsed.data.password, user.passwordHash))) return wrong();
  return Response.json({ ok: true }, { headers: { "Set-Cookie": await sessionCookie(user.id) } });
}
