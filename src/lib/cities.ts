// City centres, used as the delivery location when no exact address is given.
export const CITIES = {
  Bengaluru: { lat: 12.9716, lng: 77.5946 },
  Mumbai: { lat: 19.076, lng: 72.8777 },
  Delhi: { lat: 28.6139, lng: 77.209 },
  Hyderabad: { lat: 17.385, lng: 78.4867 },
  Chennai: { lat: 13.0827, lng: 80.2707 },
  Pune: { lat: 18.5204, lng: 73.8567 },
} as const;

export type City = keyof typeof CITIES;

export function findCity(input: string): City | undefined {
  const value = input.trim().toLowerCase();
  const alias: Record<string, string> = { bangalore: "bengaluru", "new delhi": "delhi", bombay: "mumbai", madras: "chennai" };
  const wanted = alias[value] ?? value;
  return (Object.keys(CITIES) as City[]).find((c) => c.toLowerCase() === wanted);
}
