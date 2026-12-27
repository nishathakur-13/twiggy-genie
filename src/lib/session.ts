import { eq } from "drizzle-orm";
import { jwtVerify, SignJWT } from "jose";
import { profileFromRequest } from "./auth";
import { db } from "./db";
import { profiles, type Profile } from "./db/schema";
import { OrderError } from "./services/common";

const COOKIE = "twg_session";
const secret = () => {
  if (!process.env.JWT_SECRET) throw new Error("JWT_SECRET is not set");
  return new TextEncoder().encode(process.env.JWT_SECRET);
};
const attributes = () =>
  `Path=/; HttpOnly; SameSite=Lax${process.env.NODE_ENV === "production" ? "; Secure" : ""}`;

export async function sessionCookie(userId: string) {
  const jwt = await new SignJWT({}).setProtectedHeader({ alg: "HS256" })
    .setSubject(userId).setExpirationTime("7d").sign(secret());
  return `${COOKIE}=${jwt}; ${attributes()}; Max-Age=604800`;
}

export const clearedCookie = () => `${COOKIE}=; ${attributes()}; Max-Age=0`;

/** The signed-in user, from the session cookie or a bearer token. */
export async function currentProfile(req: Request): Promise<Profile | null> {
  if (req.headers.has("authorization")) return profileFromRequest(req);
  const jwt = req.headers.get("cookie")?.match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`))?.[1];
  if (!jwt) return null;
  try {
    const { payload } = await jwtVerify(jwt, secret(), { algorithms: ["HS256"] });
    const [profile] = await db.select().from(profiles).where(eq(profiles.userId, payload.sub!));
    return profile ?? null;
  } catch {
    return null;
  }
}

/** Wraps an API route: checks sign-in and turns expected errors into JSON. */
export async function withUser(req: Request, work: (profile: Profile) => Promise<unknown>) {
  const profile = await currentProfile(req);
  if (!profile) return Response.json({ error: "Please sign in." }, { status: 401 });
  // Refuse cross-site writes made with the cookie.
  const origin = req.headers.get("origin");
  if (req.method !== "GET" && origin && new URL(origin).host !== req.headers.get("host")) {
    return Response.json({ error: "Cross-site request refused." }, { status: 403 });
  }
  try {
    return Response.json(await work(profile));
  } catch (error) {
    if (error instanceof OrderError) return Response.json({ error: error.message }, { status: 400 });
    console.error(error);
    return Response.json({ error: "Something went wrong." }, { status: 500 });
  }
}
