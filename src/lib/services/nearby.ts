import { and, eq } from "drizzle-orm";
import { CITIES } from "../cities";
import { db } from "../db";
import { profiles, restaurants, type Profile } from "../db/schema";
import { clean, OrderError, travelMinutes } from "./common";

const MAX_KM = 50;

export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const rad = (d: number) => (d * Math.PI) / 180;
  const h =
    Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/** Makes the device's position the delivery point, and returns the open restaurants closest to it. */
export async function moveToLocation(profile: Profile, lat: number, lng: number) {
  const here = { lat, lng };
  const [city, km] = Object.entries(CITIES)
    .map(([name, centre]) => [name, distanceKm(here, centre)] as const)
    .sort((a, b) => a[1] - b[1])[0];
  if (km > MAX_KM) {
    throw new OrderError(`We do not deliver there yet. The nearest city, ${city}, is ${Math.round(km)} km away.`);
  }
  const [saved] = await db.update(profiles).set({ city, lat, lng })
    .where(eq(profiles.userId, profile.userId)).returning();

  const open = await db.select().from(restaurants)
    .where(and(eq(restaurants.city, city), eq(restaurants.isOpen, true)));
  const nearby = open
    .map((r) => ({
      restaurant_id: r.id,
      name: clean(r.name),
      cuisine: clean(r.cuisine),
      rating: r.rating,
      km: Math.round(distanceKm(here, r) * 10) / 10,
      travel_minutes: travelMinutes(r, here),
    }))
    .sort((a, b) => a.km - b.km)
    .slice(0, 8);
  return { profile: saved, restaurants: nearby };
}
