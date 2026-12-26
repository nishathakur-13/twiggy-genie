import { z } from "zod";
import { newToken } from "@/lib/auth";
import { CITIES, findCity } from "@/lib/cities";
import { db } from "@/lib/db";
import { apiTokens, profiles, users } from "@/lib/db/schema";
import { normalizeAllergen } from "@/lib/guardrails/rules";

const body = z.object({
  diet: z.enum(["veg", "jain", "eggetarian", "nonveg"]),
  allergens: z.array(z.string().max(40)).max(20).default([]),
  city: z.string().max(40),
  budget: z.number().int().positive().max(100000).default(500),
});

export async function POST(req: Request) {
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "Invalid profile", issues: parsed.error.issues }, { status: 400 });
  }
  const { diet, allergens, budget } = parsed.data;
  const city = findCity(parsed.data.city);
  if (!city) {
    return Response.json({ error: `City must be one of: ${Object.keys(CITIES).join(", ")}` }, { status: 400 });
  }

  const { token, tokenHash } = newToken();
  await db.transaction(async (tx) => {
    const [user] = await tx.insert(users).values({}).returning({ id: users.id });
    await tx.insert(profiles).values({
      userId: user.id, diet, budget, city,
      allergens: allergens.map(normalizeAllergen),
      address: `${city} city centre`,
      ...CITIES[city],
    });
    await tx.insert(apiTokens).values({ tokenHash, userId: user.id });
  });

  return Response.json({ token });
}
