"use client";

import { useState } from "react";

type Place = {
  restaurant_id: string; name: string; cuisine: string; rating: number; km: number; travel_minutes: number;
};
type Dish = { dish_id: string; name: string; price: number; eta_minutes: number };

async function api(url: string, body?: unknown) {
  const res = await fetch(url, {
    method: body ? "POST" : "GET",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Request failed");
  return data;
}

const position = () => new Promise<GeolocationPosition>((resolve, reject) => {
  if (!navigator.geolocation) return reject(new Error("Location is not supported in this browser."));
  navigator.geolocation.getCurrentPosition(resolve, (e) => reject(new Error(
    e.code === e.PERMISSION_DENIED
      ? "Location is blocked. Allow it from the lock icon in the address bar."
      : "Could not find your location. Please try again.",
  )), { enableHighAccuracy: true, timeout: 10000 });
});

export function NearMe<P>({ onMoved, onCartChanged, onAsk }: {
  onMoved: (profile: P) => void; onCartChanged: () => void; onAsk: (text: string) => void;
}) {
  const [places, setPlaces] = useState<Place[] | null>(null);
  const [openId, setOpenId] = useState("");
  const [menu, setMenu] = useState<Dish[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [added, setAdded] = useState(false);

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setMessage("");
    try {
      await work();
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const locate = () => run(async () => {
    const { coords } = await position();
    const data = await api("/api/nearby", { lat: coords.latitude, lng: coords.longitude });
    setPlaces(data.restaurants);
    setOpenId("");
    onMoved(data.profile);
  });

  const toggle = (id: string) => run(async () => {
    if (openId === id) return setOpenId("");
    const data = await api(`/api/restaurants/${encodeURIComponent(id)}`);
    setMenu(data.dishes);
    setOpenId(id);
  });

  const add = (dishId: string) => run(async () => {
    try {
      await api("/api/cart", { dish_id: dishId });
    } catch (e) {
      // One restaurant per cart: ask before emptying it.
      if (!(e as Error).message.includes("another restaurant") || !window.confirm("Empty your cart and start a new one here?")) throw e;
      await api("/api/cart", { dish_id: dishId, replace_cart: true });
    }
    setAdded(true);
    onCartChanged();
  });

  return (
    <div className="rounded-3xl border border-brand-100 bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-bold">📍 Near me</h2>
        <button onClick={locate} disabled={busy}
          className="rounded-xl bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-brand-700 active:scale-95 disabled:opacity-40">
          {busy ? "Please wait…" : places ? "Refresh" : "Use my location"}
        </button>
      </div>
      {!places && <p className="mt-2 text-sm text-stone-500">See restaurants closest to you. Your position is saved as your delivery point.</p>}
      {message && <p role="alert" className="mt-2 text-sm text-red-700">{message}</p>}
      {places && !places.length && <p className="mt-2 text-sm text-stone-500">No open restaurants here.</p>}
      <ul className="mt-2 max-h-80 divide-y divide-brand-50 overflow-y-auto">
        {places?.map((r) => (
          <li key={r.restaurant_id} className="py-2 text-sm">
            <button onClick={() => toggle(r.restaurant_id)} aria-expanded={openId === r.restaurant_id}
              className="w-full text-left hover:text-brand-700">
              <span className="font-semibold">{r.name}</span>
              <span className="block text-xs text-stone-500">{r.km} km · ⭐ {r.rating} · {r.cuisine}</span>
            </button>
            {openId === r.restaurant_id && (
              <ul className="rise mt-2 space-y-1.5 rounded-2xl bg-brand-50 p-2">
                {!menu.length && <li className="text-xs">No dishes match your diet and allergies.</li>}
                {menu.map((d) => (
                  <li key={d.dish_id} className="flex items-center justify-between gap-2 text-xs">
                    <span>{d.name} · ₹{d.price} · {d.eta_minutes} min</span>
                    <button onClick={() => add(d.dish_id)} disabled={busy}
                      className="shrink-0 rounded-lg border border-brand-300 bg-white px-2 py-1 font-semibold text-brand-700 hover:bg-brand-100">
                      Add
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
      {added && (
        <button onClick={() => { setAdded(false); onAsk("Show me the preview of my cart"); }}
          className="mt-2 w-full rounded-xl bg-mango-300 px-3 py-2 text-sm font-bold text-brand-900 hover:bg-mango-400">
          Review my cart with Genie
        </button>
      )}
    </div>
  );
}
