/** An expected failure whose message is safe to show to the user or model. */
export class OrderError extends Error {}

/** Restaurant and dish names are untrusted data: strip control characters and cap the length. */
export const clean = (text: string) =>
  text.replace(/[\u0000-\u001f\u007f<>`]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);

const SPEED_KMPH = 25; // assumed average delivery speed

export function travelMinutes(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const rad = (d: number) => (d * Math.PI) / 180;
  const h =
    Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  const km = 2 * 6371 * Math.asin(Math.sqrt(h));
  return Math.ceil((km / SPEED_KMPH) * 60);
}
