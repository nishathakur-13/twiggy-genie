"use client";

import { useChat } from "@ai-sdk/react";
import { useCallback, useEffect, useState, type FormEvent } from "react";

type Profile = { diet: string; allergens: string[]; city: string; address: string; budget: number };
type Cart = {
  restaurant: string; total: number; eta_minutes: number;
  items: { dish_id: string; name: string; quantity: number; line_total: number }[];
};
type Order = { order_id: string; status: string; total: number };

const field = "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-zinc-900";
const button = "rounded-lg bg-orange-600 px-4 py-2 font-medium text-white disabled:opacity-50";
const CITIES = ["Bengaluru", "Mumbai", "Delhi", "Hyderabad", "Chennai", "Pune"];

async function api(url: string, body?: unknown, method = body ? "POST" : "GET") {
  const res = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Request failed");
  return data;
}

function readProfile(form: FormData) {
  return {
    diet: String(form.get("diet")),
    city: String(form.get("city")),
    address: String(form.get("address")),
    budget: Number(form.get("budget")),
    allergens: String(form.get("allergens")).split(",").map((a) => a.trim()).filter(Boolean),
  };
}

function ProfileFields({ value }: { value?: Profile }) {
  return (
    <>
      <label className="block text-sm">Diet
        <select name="diet" defaultValue={value?.diet ?? "veg"} className={field}>
          <option value="veg">Vegetarian</option>
          <option value="jain">Jain</option>
          <option value="eggetarian">Eggetarian</option>
          <option value="nonveg">Non-vegetarian</option>
        </select>
      </label>
      <label className="block text-sm">Allergies (comma separated)
        <input name="allergens" defaultValue={value?.allergens.join(", ")} placeholder="peanut, dairy" className={field} />
      </label>
      <label className="block text-sm">City
        <select name="city" defaultValue={value?.city ?? "Bengaluru"} className={field}>
          {CITIES.map((c) => <option key={c}>{c}</option>)}
        </select>
      </label>
      <label className="block text-sm">Address
        <input name="address" required minLength={3} defaultValue={value?.address} className={field} />
      </label>
      <label className="block text-sm">Usual budget (₹)
        <input name="budget" type="number" min={1} required defaultValue={value?.budget ?? 500} className={field} />
      </label>
    </>
  );
}

function SignIn({ onDone }: { onDone: () => void }) {
  const [signup, setSignup] = useState(true);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const account = { email: form.get("email"), password: form.get("password") };
    try {
      await api(signup ? "/api/auth/signup" : "/api/auth/login",
        signup ? { ...account, ...readProfile(form) } : account);
      onDone();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <main className="mx-auto max-w-sm space-y-3 p-6">
      <h1 className="text-2xl font-bold">Twiggy Genie</h1>
      <form onSubmit={submit} className="space-y-3">
        <label className="block text-sm">Email<input name="email" type="email" required className={field} /></label>
        <label className="block text-sm">Password
          <input name="password" type="password" required minLength={8} className={field} />
        </label>
        {signup && <ProfileFields />}
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <button className={`${button} w-full`}>{signup ? "Sign up" : "Log in"}</button>
      </form>
      <button className="text-sm underline" onClick={() => { setSignup(!signup); setError(""); }}>
        {signup ? "I already have an account" : "Create an account"}
      </button>
    </main>
  );
}

type Recognition = {
  lang: string; start: () => void;
  onresult: (e: { results: { 0: { 0: { transcript: string } } } }) => void;
};

function Genie({ profile, onProfile, onSignOut }: {
  profile: Profile; onProfile: (p: Profile) => void; onSignOut: () => void;
}) {
  const [input, setInput] = useState("");
  const [cart, setCart] = useState<Cart | null>(null);
  const [order, setOrder] = useState<Order | null>(null);
  const [speak, setSpeak] = useState(false);
  const [note, setNote] = useState("");

  const refreshCart = useCallback(() => {
    api("/api/cart").then((d) => setCart(d.cart)).catch(() => {});
  }, []);

  const { messages, sendMessage, status, error, setMessages } = useChat({
    onFinish: ({ message }) => {
      refreshCart();
      if (speak) {
        const text = message.parts.map((p) => (p.type === "text" ? p.text : "")).join(" ");
        window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
      }
    },
  });
  const busy = status === "submitted" || status === "streaming";

  useEffect(refreshCart, [refreshCart, messages.length]);
  useEffect(() => {
    const source = new EventSource("/api/orders/stream");
    source.onmessage = (e) => setOrder(JSON.parse(e.data));
    return () => source.close();
  }, []);

  function send(text: string) {
    if (!text.trim() || busy) return;
    void sendMessage({ text });
    setInput("");
  }

  function listen() {
    const w = window as unknown as Record<string, new () => Recognition>;
    const Speech = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Speech) return setNote("Voice input is not supported in this browser.");
    const recognition = new Speech();
    recognition.lang = "en-IN";
    recognition.onresult = (e) => setInput(e.results[0][0].transcript);
    recognition.start();
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      const data = await api("/api/profile", readProfile(new FormData(event.currentTarget)), "PUT");
      onProfile(data.profile);
      setNote("Profile saved.");
    } catch (e) {
      setNote((e as Error).message);
    }
  }

  return (
    <main className="mx-auto grid max-w-5xl gap-4 p-4 md:grid-cols-[1fr_20rem]">
      <section className="flex h-[85vh] flex-col rounded-xl border border-zinc-300">
        <header className="flex justify-between border-b border-zinc-300 p-3">
          <h1 className="font-bold">Twiggy Genie</h1>
          <div className="flex gap-3 text-sm">
            <button onClick={() => setSpeak(!speak)}>{speak ? "Voice replies: on" : "Voice replies: off"}</button>
            <button onClick={() => setMessages([])} className="underline">New chat</button>
          </div>
        </header>
        <div className="flex-1 space-y-3 overflow-y-auto p-3">
          {!messages.length && (
            <p className="text-sm opacity-70">Try: order something spicy under 300 that arrives in 45 minutes</p>
          )}
          {messages.map((m) => (
            <div key={m.id} className={m.role === "user" ? "text-right" : ""}>
              {m.parts.map((part, i) => {
                if (part.type === "text") {
                  return (
                    <p key={i} className={`inline-block max-w-[85%] whitespace-pre-wrap rounded-xl px-3 py-2 text-left ${m.role === "user" ? "bg-orange-600 text-white" : "bg-zinc-500/15"}`}>
                      {part.text}
                    </p>
                  );
                }
                if (part.type !== "dynamic-tool" && !part.type.startsWith("tool-")) return null;
                const tool = part as { type: string; toolName?: string; input?: unknown; output?: { isError?: boolean; content?: { text?: string }[] } };
                const name = tool.toolName ?? tool.type.slice(5);
                const state = !tool.output ? "running" : tool.output.isError ? "refused" : "done";
                return (
                  <details key={i} className="my-1 text-left text-xs opacity-70">
                    <summary>🔧 {name}: {state}</summary>
                    <pre className="max-h-40 overflow-auto whitespace-pre-wrap">
                      {JSON.stringify(tool.input)}{"\n"}{tool.output?.content?.[0]?.text}
                    </pre>
                  </details>
                );
              })}
            </div>
          ))}
          {order && (
            <p className="rounded-lg border border-green-600 p-2 text-sm">
              Latest order (₹{order.total}): <b>{order.status.replaceAll("_", " ")}</b>
            </p>
          )}
          {busy && <p className="text-sm opacity-60">Genie is working…</p>}
          {error && <p role="alert" className="text-sm text-red-600">{error.message}</p>}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); send(input); }} className="flex gap-2 border-t border-zinc-300 p-3">
          <button type="button" onClick={listen} aria-label="Speak">🎤</button>
          <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="What would you like?" className={field} />
          <button className={button} disabled={busy}>Send</button>
        </form>
      </section>

      <aside className="space-y-4">
        <div className="rounded-xl border border-zinc-300 p-3">
          <h2 className="font-bold">Cart</h2>
          {!cart && <p className="text-sm opacity-70">Your cart is empty.</p>}
          {cart && (
            <div className="text-sm">
              <p className="opacity-70">{cart.restaurant} · about {cart.eta_minutes} min</p>
              {cart.items.map((i) => (
                <p key={i.dish_id} className="flex justify-between gap-2">
                  <span>{i.quantity} × {i.name}</span><span>₹{i.line_total}</span>
                </p>
              ))}
              <p className="mt-2 flex justify-between font-bold"><span>Total</span><span>₹{cart.total}</span></p>
            </div>
          )}
        </div>
        <details className="rounded-xl border border-zinc-300 p-3">
          <summary className="font-bold">Profile</summary>
          <form onSubmit={saveProfile} className="mt-2 space-y-2">
            <ProfileFields value={profile} />
            <button className={button}>Save</button>
          </form>
        </details>
        {note && <p className="text-sm">{note}</p>}
        <button className="text-sm underline" onClick={() => api("/api/auth/logout", {}).then(onSignOut)}>Log out</button>
      </aside>
    </main>
  );
}

export default function Home() {
  const [profile, setProfile] = useState<Profile | null | undefined>(undefined);
  const load = useCallback(() => {
    api("/api/profile").then((d) => setProfile(d.profile)).catch(() => setProfile(null));
  }, []);
  useEffect(load, [load]);

  if (profile === undefined) return <p className="p-6">Loading…</p>;
  if (!profile) return <SignIn onDone={load} />;
  return <Genie profile={profile} onProfile={setProfile} onSignOut={() => setProfile(null)} />;
}
