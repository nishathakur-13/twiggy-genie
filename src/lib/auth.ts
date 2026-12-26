import { createHash, randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "./db";
import { apiTokens, profiles } from "./db/schema";

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export function newToken() {
  const token = `twg_${randomBytes(32).toString("base64url")}`;
  return { token, tokenHash: hashToken(token) }; // only the hash is stored
}

/** Returns the profile (with userId) for "Authorization: Bearer <token>", or null. */
export async function profileFromRequest(req: Request) {
  const match = /^Bearer\s+(\S+)$/i.exec(req.headers.get("authorization") ?? "");
  if (!match) return null;
  const [row] = await db
    .select({ profile: profiles })
    .from(apiTokens)
    .innerJoin(profiles, eq(profiles.userId, apiTokens.userId))
    .where(eq(apiTokens.tokenHash, hashToken(match[1])));
  return row?.profile ?? null;
}
