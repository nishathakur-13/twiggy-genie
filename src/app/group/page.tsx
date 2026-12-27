"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

type Line = { dish_id: string; name: string; quantity: number; line_total: number };
type Group = {
  code: string; restaurant_id: string; restaurant: string; is_host: boolean; order_id: string | null;
  total: number; eta_minutes: number;
  people: { name: string; you: boolean; host: boolean; subtotal: number; items: Line[] }[];
};
type Dish = { dish_id: string; name: string; price: number; veg_type: string };
type Restaurant = { restaurant_id: string; name: string; cuisine: string; rating: number };
type Preview = { confirmation_id: string; total: number; eta_minutes: number; requires_high_value_confirmation: boolean };

const card = "rounded-3xl border border-brand-100 bg-white p-4 shadow-sm";
const button = "rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700 active:scale-95 disabled:opacity-40";
const small = "grid h-8 w-8 place-items-center rounded-full border border-brand-300 font-bold text-brand-700 hover:bg-brand-50 disabled:opacity-30";

async function api(url: string, body?: unknown) {
  const res = await fetch(url, {
    method: body ? "POST" : "GET",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error ?? "Request failed"), { status: res.status });
  return data;
}

export default function GroupPage() {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [code, setCode] = useState("");
  const [typed, setTyped] = useState("");
  const [group, setGroup] = useState<Group | null>(null);
  const [menu, setMenu] = useState<Dish[]>([]);
  const [places, setPlaces] = useState<Restaurant[]>([]);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [secondYes, setSecondYes] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await work();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    const fromLink = new URLSearchParams(window.location.search).get("code") ?? "";
    api("/api/profile").then(() => {
      setSignedIn(true);
      setCode(fromLink);
      if (!fromLink) api("/api/restaurants?limit=10").then((d) => setPlaces(d.restaurants)).catch(() => {});
    }).catch(() => setSignedIn(false));
  }, []);

  const refresh = useCallback(() => {
    if (code) api(`/api/group/${encodeURIComponent(code)}`).then(setGroup).catch((e) => setError(e.message));
  }, [code]);

  // Friends add from their own phones, so look for changes every few seconds.
  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, 4000);
    return () => clearInterval(timer);
  }, [refresh]);

  const restaurantId = group?.restaurant_id;
  useEffect(() => {
    if (restaurantId) api(`/api/restaurants/${restaurantId}`).then((d) => setMenu(d.dishes)).catch((e) => setError(e.message));
  }, [restaurantId]);

  const open = (next: string) => {
    window.history.replaceState(null, "", `/group?code=${encodeURIComponent(next)}`);
    setCode(next);
  };
  const mine = group?.people.find((p) => p.you)?.items ?? [];
  const quantityOf = (id: string) => mine.find((i) => i.dish_id === id)?.quantity ?? 0;
  const change = (dishId: string, quantity: number) => run(async () => {
    setPreview(null);
    setGroup(await api(`/api/group/${code}/items`, { dish_id: dishId, quantity }));
  });
  // A preview is only good for the exact total it showed.
  const current = preview && group && preview.total === group.total ? preview : null;

  return (
    <main className="mx-auto w-full max-w-4xl space-y-4 p-4">
      <header className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-extrabold text-brand-900">👥 Group order</h1>
        <Link href="/" className="text-sm font-semibold text-brand-700 hover:underline">← Back to Genie</Link>
      </header>
      {error && <p role="alert" className="rise rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      {signedIn === false && (
        <div className={card}>
          <p className="text-sm">Sign in first, so your own diet and allergies are checked. Then open the group link again.</p>
          <Link href="/" className={`${button} mt-3 inline-block`}>Sign in</Link>
        </div>
      )}

      {signedIn && !code && (
        <>
          <form className={`${card} flex gap-2`} onSubmit={(e) => { e.preventDefault(); if (typed.trim()) open(typed.trim()); }}>
            <input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Have a code? Type it here"
              aria-label="Group code" className="min-w-0 flex-1 rounded-xl border border-stone-200 bg-stone-50 px-3 text-sm" />
            <button className={button}>Join</button>
          </form>
          <section className={card}>
            <h2 className="font-bold">Or start one: pick a restaurant</h2>
            <ul className="mt-2 divide-y divide-brand-50">
              {places.map((r) => (
                <li key={r.restaurant_id} className="flex items-center justify-between gap-3 py-2">
                  <span className="text-sm"><b>{r.name}</b> · {r.cuisine} · ⭐ {r.rating}</span>
                  <button disabled={busy} className={button}
                    onClick={() => run(async () => open((await api("/api/group", { restaurant_id: r.restaurant_id })).code))}>
                    Start
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}

      {signedIn && group && (
        <>
          <section className={`${card} flex flex-wrap items-center justify-between gap-3`}>
            <p><b>{group.restaurant}</b><span className="ml-2 text-sm text-stone-500">Code {group.code}</span></p>
            <button className={button} onClick={() => navigator.clipboard.writeText(window.location.href).then(() => setCopied(true))}>
              {copied ? "Link copied ✓" : "Copy invite link"}
            </button>
          </section>

          {group.order_id ? (
            <p className="rise rounded-2xl border-4 border-white bg-mango-300 p-4 text-center font-extrabold text-brand-900 shadow-lg">
              🎉 Group order placed! {group.is_host ? "Track it on the Genie page." : "The host can track it."}
            </p>
          ) : (
            <section className={card}>
              <h2 className="font-bold">Add your food</h2>
              <p className="text-xs text-stone-500">Only dishes safe for your diet and allergies are shown.</p>
              <ul className="mt-2 max-h-96 divide-y divide-brand-50 overflow-y-auto">
                {menu.map((d) => (
                  <li key={d.dish_id} className="flex items-center justify-between gap-3 py-2 text-sm">
                    <span>{d.name} · ₹{d.price}</span>
                    <span className="flex shrink-0 items-center gap-2">
                      <button aria-label={`Remove one ${d.name}`} className={small} disabled={busy || !quantityOf(d.dish_id)}
                        onClick={() => change(d.dish_id, quantityOf(d.dish_id) - 1)}>−</button>
                      <b className="w-5 text-center">{quantityOf(d.dish_id)}</b>
                      <button aria-label={`Add one ${d.name}`} className={small} disabled={busy || quantityOf(d.dish_id) >= 20}
                        onClick={() => change(d.dish_id, quantityOf(d.dish_id) + 1)}>+</button>
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className={card}>
            <h2 className="font-bold">Bill split</h2>
            {!group.people.length && <p className="mt-1 text-sm text-stone-500">Nobody has added anything yet.</p>}
            {group.people.map((p, i) => (
              <div key={i} className="mt-3 border-t border-brand-50 pt-2 text-sm">
                <p className="flex justify-between font-semibold">
                  <span>{p.name}{p.you && " (you)"}{p.host && " · host"}</span><span>₹{p.subtotal}</span>
                </p>
                {p.items.map((line) => (
                  <p key={line.dish_id} className="flex justify-between text-stone-600">
                    <span>{line.quantity}× {line.name}</span><span>₹{line.line_total}</span>
                  </p>
                ))}
              </div>
            ))}
            <p className="mt-3 flex justify-between border-t border-dashed border-brand-300 pt-2 font-extrabold">
              <span>Total</span><span>₹{group.total}</span>
            </p>

            {group.is_host && !group.order_id && !current && (
              <button disabled={busy || !group.total} className={`${button} mt-3 w-full`}
                onClick={() => run(async () => { setSecondYes(false); setPreview(await api(`/api/group/${code}/preview`, {})); })}>
                Review order
              </button>
            )}
            {group.is_host && !group.order_id && current && (
              <div className="rise mt-3 rounded-2xl bg-brand-50 p-3 text-sm">
                <p>Total ₹{current.total}, about {current.eta_minutes} minutes. Nothing is ordered until you confirm.</p>
                {current.requires_high_value_confirmation && (
                  <label className="mt-2 flex items-center gap-2 font-semibold">
                    <input type="checkbox" checked={secondYes} onChange={(e) => setSecondYes(e.target.checked)} />
                    This is above ₹2000. Yes, I am sure.
                  </label>
                )}
                <button disabled={busy || (current.requires_high_value_confirmation && !secondYes)} className={`${button} mt-2 w-full`}
                  onClick={() => run(async () => {
                    // After any failure the old review is dropped, so the host can review again.
                    await api(`/api/group/${code}/place`, { confirmation_id: current.confirmation_id, confirm_high_value: secondYes })
                      .catch((e) => { setPreview(null); refresh(); throw e; });
                    refresh();
                  })}>
                  ✓ Confirm and place order
                </button>
              </div>
            )}
            {!group.is_host && !group.order_id && <p className="mt-2 text-xs text-stone-500">The host places the order.</p>}
          </section>
        </>
      )}
    </main>
  );
}
