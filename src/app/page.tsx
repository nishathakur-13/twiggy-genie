"use client";

import { useChat } from "@ai-sdk/react";
import Link from "next/link";
import { NearMe } from "./near-me";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { STATES } from "@/lib/cities";

type Profile = { diet: string; allergens: string[]; city: string; address: string; budget: number };
type Cart = {
  restaurant: string; total: number; eta_minutes: number;
  items: { dish_id: string; name: string; quantity: number; line_total: number }[];
};
type Order = { order_id: string; status: string; total: number };

const field = "mt-1 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2.5 text-sm text-stone-900 outline-none transition focus:border-brand-500 focus:bg-white focus:ring-4 focus:ring-brand-100";
const labelStyle = "block text-xs font-semibold text-stone-600";
const button = "rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700 active:scale-95 disabled:opacity-40";
const ghost = "rounded-lg px-2.5 py-1 font-medium text-stone-600 hover:bg-stone-100";
const card = "rounded-3xl border border-brand-100 bg-white p-4 shadow-sm transition-shadow hover:shadow-lg";
const DIET_LABELS: Record<string, string> = { veg: "Vegetarian", jain: "Jain", eggetarian: "Eggetarian", nonveg: "Non-vegetarian" };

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

/** The chat shows plain text, so drop the Markdown marks the model sometimes adds. */
const plain = (text: string) => text.replace(/\*\*|__|`|^#{1,6}\s+/gm, "");

function readProfile(form: FormData) {
  return {
    diet: String(form.get("diet")),
    city: String(form.get("city")),
    address: String(form.get("address")),
    budget: Number(form.get("budget")),
    allergens: String(form.get("allergens")).split(",").map((a) => a.trim()).filter(Boolean),
  };
}

function Logo({ light }: { light?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <span aria-hidden className="grid h-9 w-9 place-items-center rounded-xl bg-brand-600 text-lg shadow-md -rotate-6 ring-2 ring-mango-400">🍲</span>
      <span className={`text-lg font-extrabold tracking-tight ${light ? "text-white" : "text-stone-900"}`}>
        Twiggy <span className={light ? "text-brand-300" : "text-brand-600"}>Genie</span>
      </span>
    </span>
  );
}

/** A steaming bowl, drawn here so it stays sharp and loads instantly. */
function Bowl({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 110" className={className} aria-hidden>
      {[38, 60, 82].map((x, i) => (
        <path key={x} d={`M${x} 40c-9-9 9-15 0-27`} fill="none" stroke="#c8367a" strokeWidth="4" strokeLinecap="round"
          className="steam" style={{ animationDelay: `${i * 0.5}s` }} />
      ))}
      <ellipse cx="60" cy="56" rx="50" ry="11" fill="#ffd35c" />
      <circle cx="44" cy="54" r="5" fill="#2f9e6e" /><circle cx="68" cy="52" r="6" fill="#e2552f" /><circle cx="82" cy="57" r="4" fill="#2f9e6e" />
      <path d="M10 56c2 28 22 44 50 44s48-16 50-44c-12 9-88 9-100 0z" fill="#a61e62" />
      <path d="M26 74c8 6 18 9 28 10" fill="none" stroke="#f0a3c4" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

function Sticker({ icon, className, tilt, delay }: { icon: string; className: string; tilt: number; delay: number }) {
  return (
    <span aria-hidden className={`sticker float h-16 w-16 text-3xl ${className}`}
      style={{ "--tilt": `${tilt}deg`, animationDelay: `${delay}s` } as CSSProperties}>
      {icon}
    </span>
  );
}

function Underline() {
  return (
    <svg viewBox="0 0 200 14" preserveAspectRatio="none" className="absolute -bottom-2 left-0 h-3 w-full" aria-hidden>
      <path d="M3 9C50 3 130 2 197 7" fill="none" stroke="#ffb81f" strokeWidth="5" strokeLinecap="round" className="draw" />
    </svg>
  );
}

function Confetti() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-0">
      {Array.from({ length: 24 }, (_, i) => (
        <span key={i} className="confetti absolute h-2.5 w-1.5 rounded-sm"
          style={{
            left: `${(i * 37) % 100}%`,
            background: ["#a61e62", "#ffb81f", "#2f9e6e", "#e2552f"][i % 4],
            animationDelay: `${(i % 6) * 0.08}s`,
          }} />
      ))}
    </div>
  );
}

/** Pick a state first; the city list then shows only that state's places. */
function StateAndCity({ city }: { city: string }) {
  const [picked, setPicked] = useState(() => ({
    state: Object.keys(STATES).find((s) => city in STATES[s]) ?? "Uttarakhand",
    city,
  }));
  return (
    <>
      <label className={labelStyle}>State
        <select value={picked.state} className={field}
          onChange={(e) => setPicked({ state: e.target.value, city: Object.keys(STATES[e.target.value])[0] })}>
          {Object.keys(STATES).map((s) => <option key={s}>{s}</option>)}
        </select>
      </label>
      <label className={`${labelStyle} col-span-2`}>City / district
        <select name="city" value={picked.city} className={field}
          onChange={(e) => setPicked({ ...picked, city: e.target.value })}>
          {Object.keys(STATES[picked.state]).map((c) => <option key={c}>{c}</option>)}
        </select>
      </label>
    </>
  );
}

function ProfileFields({ value }: { value?: Profile }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <label className={labelStyle}>Diet
        <select name="diet" defaultValue={value?.diet ?? "veg"} className={field}>
          <option value="veg">Vegetarian</option>
          <option value="jain">Jain</option>
          <option value="eggetarian">Eggetarian</option>
          <option value="nonveg">Non-vegetarian</option>
        </select>
      </label>
      <StateAndCity city={value?.city ?? "Dehradun"} />
      <label className={`${labelStyle} col-span-2`}>Allergies (comma separated)
        <input name="allergens" defaultValue={value?.allergens.join(", ")} placeholder="peanut, dairy" className={field} />
      </label>
      <label className={`${labelStyle} col-span-2`}>Address
        <input name="address" required minLength={3} defaultValue={value?.address} placeholder="Flat, street, area" className={field} />
      </label>
      <label className={`${labelStyle} col-span-2`}>Usual budget (₹)
        <input name="budget" type="number" min={1} required defaultValue={value?.budget ?? 500} className={field} />
      </label>
    </div>
  );
}

function SignIn({ onDone }: { onDone: () => void }) {
  const [signup, setSignup] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const account = { email: form.get("email"), password: form.get("password") };
    setSaving(true);
    setError("");
    try {
      await api(signup ? "/api/auth/signup" : "/api/auth/login",
        signup ? { ...account, ...readProfile(form) } : account);
      onDone();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      <section className="relative hidden flex-col justify-between overflow-hidden bg-brand-900 p-12 text-white lg:flex">
        <div aria-hidden className="absolute -right-32 -top-32 h-96 w-96 rounded-full bg-brand-600/50 blur-3xl" />
        <div className="absolute right-10 top-24"><Sticker icon="🍕" className="bg-mango-300" tilt={12} delay={0} /></div>
        <div className="absolute right-32 bottom-40"><Sticker icon="🥗" className="bg-emerald-200" tilt={-10} delay={1.2} /></div>
        <div className="absolute right-8 bottom-16"><Sticker icon="🍨" className="bg-brand-100" tilt={8} delay={2} /></div>
        <Logo light />
        <div className="relative max-w-md">
          <Bowl className="mb-4 w-36" />
          <h1 className="text-5xl font-extrabold leading-tight tracking-tight">Just say what you <span className="relative inline-block text-mango-300">feel like eating.<Underline /></span></h1>
          <p className="mt-4 text-lg text-brand-100">Genie finds it, checks it against your diet and allergies, and orders only after you say yes.</p>
          <ul className="mt-8 space-y-3 text-brand-100">
            <li>🥗 Respects vegetarian, Jain and eggetarian diets</li>
            <li>🛡️ Blocks dishes with your allergens</li>
            <li>✅ Always shows a preview before ordering</li>
          </ul>
        </div>
        <p className="text-sm text-brand-300">All states and union territories of India</p>
      </section>

      <section className="flex items-center justify-center p-5">
        <div className="rise w-full max-w-md">
          <div className="mb-6 lg:hidden"><Logo /></div>
          <div className="rounded-3xl border border-stone-200 bg-white p-6 shadow-xl shadow-stone-900/5 sm:p-8">
            <h2 className="text-2xl font-bold">{signup ? "Create your account" : "Welcome back"}</h2>
            <p className="mt-1 text-sm text-stone-500">
              {signup ? "Tell us how you eat, once." : "Log in to continue ordering."}
            </p>
            <form onSubmit={submit} className="mt-5 space-y-3">
              <label className={labelStyle}>Email<input name="email" type="email" required autoComplete="email" className={field} /></label>
              <label className={labelStyle}>Password
                <input name="password" type="password" required minLength={8} autoComplete={signup ? "new-password" : "current-password"} className={field} />
              </label>
              {signup && <ProfileFields />}
              {error && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
              <button className={`${button} w-full`} disabled={saving}>
                {saving ? "Please wait…" : signup ? "Create account" : "Log in"}
              </button>
            </form>
            <button className="mt-4 w-full text-sm font-medium text-stone-600 hover:text-brand-700" onClick={() => { setSignup(!signup); setError(""); }}>
              {signup ? "I already have an account" : "Create an account"}
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}

type Recognition = {
  lang: string; start: () => void;
  onresult: (e: { results: { 0: { 0: { transcript: string } } } }) => void;
};

type ToolPart = {
  type: string; toolName?: string; input?: unknown;
  output?: { isError?: boolean; content?: { text?: string }[] };
};

const TOOL_LABELS: Record<string, string> = {
  search_restaurants: "Searching restaurants", get_menu: "Reading the menu", add_to_cart: "Updating your cart",
  view_cart: "Checking your cart", preview_order: "Preparing the preview", place_order: "Placing the order",
  track_order: "Tracking the order", cancel_order: "Cancelling the order",
};

const SUGGESTIONS = [
  ["🌶️", "Order something spicy under 400"],
  ["🥪", "A light vegetarian lunch"],
  ["🍨", "A dessert under 200"],
  ["🔁", "Order my usual"],
];

const STAGES = ["PLACED", "ACCEPTED", "PREPARING", "OUT_FOR_DELIVERY", "DELIVERED"];
const STAGE_LABELS = ["Placed", "Accepted", "Preparing", "On the way", "Delivered"];

function OrderStatus({ order }: { order: Order }) {
  const step = STAGES.indexOf(order.status);
  return (
    <div className={card}>
      <div className="flex items-baseline justify-between">
        <h2 className="font-bold">Latest order</h2>
        <span className="text-sm text-stone-500">₹{order.total}</span>
      </div>
      {step < 0 ? (
        <p className="mt-2 text-sm font-medium text-red-700">Cancelled</p>
      ) : (
        <>
        <div aria-hidden className="relative mt-3 h-9 border-b-2 border-dashed border-brand-300">
          <span className="absolute bottom-0 transition-all duration-1000" style={{ left: `calc(${step * 25}% - ${step * 0.45}rem)` }}>
            <span className={`inline-block text-2xl ${step < 4 ? "bob" : ""}`}>{step < 4 ? <span className="inline-block -scale-x-100">🛵</span> : "🏠"}</span>
          </span>
        </div>
        <ol className="mt-3">
          {STAGE_LABELS.map((label, i) => (
            <li key={label} className="flex gap-3">
              <span className="flex flex-col items-center">
                <span className={`mt-1 h-3 w-3 rounded-full ${i <= step ? "bg-emerald-600" : "bg-stone-200"} ${i === step && step < 4 ? "ring-4 ring-emerald-100" : ""}`} />
                {i < 4 && <span className={`h-4 w-0.5 ${i < step ? "bg-emerald-600" : "bg-stone-200"}`} />}
              </span>
              <span className={`text-sm ${i === step ? "font-semibold" : i < step ? "text-stone-600" : "text-stone-400"}`}>{label}</span>
            </li>
          ))}
        </ol>
        </>
      )}
    </div>
  );
}

function Genie({ profile, onProfile, onSignOut }: {
  profile: Profile; onProfile: (p: Profile) => void; onSignOut: () => void;
}) {
  const [input, setInput] = useState("");
  const [cart, setCart] = useState<Cart | null>(null);
  const [order, setOrder] = useState<Order | null>(null);
  const [speak, setSpeak] = useState(false);
  const [note, setNote] = useState("");
  const bottom = useRef<HTMLDivElement>(null);

  const refreshCart = useCallback(() => {
    api("/api/cart").then((d) => setCart(d.cart)).catch(() => {});
  }, []);

  const { messages, sendMessage, status, error, setMessages } = useChat({
    onFinish: ({ message }) => {
      refreshCart();
      if (speak) {
        const text = message.parts.map((p) => (p.type === "text" ? p.text : "")).join(" ");
        window.speechSynthesis.speak(new SpeechSynthesisUtterance(plain(text)));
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
  useEffect(() => {
    if (messages.length) bottom.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages, busy]);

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

  // Offer one-tap answers when the last reply is waiting for a yes.
  const last = messages.at(-1);
  const awaitingYes = !busy && !!cart && last?.role === "assistant" && last.parts.some((part) => {
    const tool = part as unknown as ToolPart;
    const name = tool.toolName ?? tool.type.slice(5);
    return (name === "preview_order" && !!tool.output && !tool.output.isError) ||
      (name === "place_order" && !!tool.output?.isError);
  });

  const justPlaced = !busy && last?.role === "assistant" && last.parts.some((part) => {
    const tool = part as unknown as ToolPart;
    return (tool.toolName ?? tool.type.slice(5)) === "place_order" && !!tool.output && !tool.output.isError;
  });

  return (
    <div className="flex min-h-dvh flex-col lg:h-dvh">
      <header className="border-b-4 border-mango-400 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <Logo />
          <div className="flex items-center gap-2 text-sm">
            <span className="hidden rounded-full bg-stone-100 px-3 py-1 text-stone-600 sm:inline">📍 {profile.city}</span>
            <Link href="/group" className={ghost}>👥 Group order</Link>
            <button onClick={() => api("/api/auth/logout", {}).then(onSignOut)} className={ghost}>Log out</button>
          </div>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-6xl flex-1 gap-4 p-4 lg:min-h-0 lg:grid-cols-[1fr_21rem]">
        <section className="flex h-[75dvh] flex-col overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-sm lg:h-auto lg:min-h-0">
          <div className="flex items-center justify-between border-b border-stone-100 px-4 py-2.5">
            <p className="flex items-center gap-2 text-sm text-stone-600">
              <span className={`h-2 w-2 rounded-full ${busy ? "animate-pulse bg-brand-500" : "bg-emerald-500"}`} />
              {busy ? "Genie is working…" : "Genie is ready"}
            </p>
            <div className="flex gap-1 text-sm">
              <button onClick={() => setSpeak(!speak)} aria-pressed={speak} className={ghost}>{speak ? "🔊 Voice on" : "🔇 Voice off"}</button>
              <button onClick={() => setMessages([])} className={ghost}>New chat</button>
            </div>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-4">
            {!messages.length && (
              <div className="rise mx-auto flex h-full max-w-md flex-col justify-center text-center">
                <div className="relative mx-auto">
                  <Bowl className="w-28" />
                  <span className="absolute -left-14 top-6"><Sticker icon="🌶️" className="bg-brand-100" tilt={-12} delay={0.3} /></span>
                  <span className="absolute -right-14 top-2"><Sticker icon="🥟" className="bg-mango-100" tilt={10} delay={1.4} /></span>
                </div>
                <h1 className="mt-3 text-2xl font-bold">What are you <span className="relative inline-block text-brand-600">craving?<Underline /></span></h1>
                <p className="mt-1 text-sm text-stone-500">Ask in English or Hinglish. Nothing is ordered until you say yes.</p>
                <div className="mt-5 grid gap-2 sm:grid-cols-2">
                  {SUGGESTIONS.map(([icon, text]) => (
                    <button key={text} onClick={() => send(text)} className="rounded-2xl border border-stone-200 p-3 text-left text-sm font-medium transition duration-200 hover:-translate-y-1 hover:border-brand-500 hover:bg-mango-100 hover:shadow-md">
                      <span aria-hidden className="mr-2">{icon}</span>{text}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {messages.map((m) => (
              <div key={m.id} className={`rise flex flex-col gap-1.5 ${m.role === "user" ? "items-end" : "items-start"}`}>
                {m.parts.map((part, i) => {
                  if (part.type === "text") {
                    return (
                      <p key={i} className={`max-w-[88%] whitespace-pre-wrap break-words rounded-2xl px-4 py-2.5 text-[15px] leading-relaxed ${m.role === "user" ? "rounded-br-md bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-md" : "rounded-bl-md bg-brand-50"}`}>
                        {plain(part.text)}
                      </p>
                    );
                  }
                  if (part.type !== "dynamic-tool" && !part.type.startsWith("tool-")) return null;
                  const tool = part as unknown as ToolPart;
                  const name = tool.toolName ?? tool.type.slice(5);
                  const mark = !tool.output ? "⏳" : tool.output.isError ? "⚠️" : "✓";
                  return (
                    <details key={i} className="max-w-full text-xs text-stone-500">
                      <summary className="cursor-pointer list-none rounded-full border border-stone-200 bg-white px-3 py-1 hover:bg-stone-50">
                        <span className={`mr-1.5 font-bold ${mark === "✓" ? "text-emerald-600" : ""}`}>{mark}</span>
                        {TOOL_LABELS[name] ?? name}
                      </summary>
                      <pre className="mt-1 max-h-40 overflow-auto whitespace-pre-wrap break-all rounded-xl bg-stone-900 p-3 text-stone-200">
                        {name} {JSON.stringify(tool.input)}{"\n"}{tool.output?.content?.[0]?.text}
                      </pre>
                    </details>
                  );
                })}
              </div>
            ))}
            {status === "submitted" && (
              <div className="rise flex w-fit items-center gap-1.5 rounded-2xl rounded-bl-md bg-brand-50 px-4 py-3" role="status" aria-label="Genie is typing">
                {[0, 1, 2].map((i) => <span key={i} className="hop h-2 w-2 rounded-full bg-brand-600" style={{ animationDelay: `${i * 0.15}s` }} />)}
              </div>
            )}
            {justPlaced && (
              <div key={last!.id} className="relative flex justify-center py-2">
                <Confetti />
                <p className="pop rounded-2xl border-4 border-white bg-mango-300 px-5 py-2 text-lg font-extrabold text-brand-900 shadow-lg">🎉 Order placed!</p>
              </div>
            )}
            {awaitingYes && (
              <p className="rise flex items-center gap-2 text-sm italic text-brand-700">
                <span aria-hidden className="bob inline-block text-lg">👇</span> Nothing is ordered until you tap yes
              </p>
            )}
            {awaitingYes && (
              <div className="rise flex gap-2">
                <button onClick={() => send("yes")} className={button}>✓ Yes, place order</button>
                <button onClick={() => send("no, do not order")} className="rounded-xl border border-stone-300 px-4 py-2.5 text-sm font-medium hover:bg-stone-50">Not now</button>
              </div>
            )}
            {error && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error.message}</p>}
            <div ref={bottom} />
          </div>

          <form onSubmit={(e) => { e.preventDefault(); send(input); }} className="flex gap-2 border-t border-stone-100 p-3">
            <button type="button" onClick={listen} aria-label="Speak" className="shrink-0 rounded-xl border border-stone-200 px-3 hover:bg-stone-50">🎤</button>
            <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Try “paneer under 300, no peanuts”" aria-label="Message" className={`${field} min-w-0`} />
            <button className={button} disabled={busy || !input.trim()}>Send</button>
          </form>
        </section>

        <aside className="space-y-4 lg:min-h-0 lg:overflow-y-auto">
          <NearMe<Profile> onMoved={onProfile} onCartChanged={refreshCart} onAsk={send} />

          <div className={card}>
            <h2 className="font-bold">🛒 Your cart</h2>
            {!cart && <p className="mt-2 text-sm text-stone-500">Nothing here yet. Ask Genie for a dish.</p>}
            {cart && (
              <div className="mt-2 text-sm">
                <p className="text-stone-500">{cart.restaurant} · about {cart.eta_minutes} min</p>
                <ul className="mt-3 space-y-2">
                  {cart.items.map((i) => (
                    <li key={i.dish_id} className="flex justify-between gap-3">
                      <span><span className="mr-2 rounded-md bg-brand-50 px-1.5 py-0.5 font-semibold text-brand-700">{i.quantity}×</span>{i.name}</span>
                      <span className="shrink-0">₹{i.line_total}</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 flex justify-between border-t border-dashed border-stone-200 pt-3 text-base font-bold"><span>Total</span><span>₹{cart.total}</span></p>
              </div>
            )}
          </div>

          {order && <OrderStatus order={order} />}

          <div className={card}>
            <h2 className="font-bold">Your preferences</h2>
            <div className="mt-2 flex flex-wrap gap-1.5 text-xs font-medium">
              <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-emerald-800">{DIET_LABELS[profile.diet]}</span>
              {profile.allergens.map((a) => <span key={a} className="rounded-full bg-red-50 px-2.5 py-1 text-red-700">No {a.replaceAll("_", " ")}</span>)}
              <span className="rounded-full bg-stone-100 px-2.5 py-1 text-stone-700">Budget ₹{profile.budget}</span>
            </div>
            <details className="mt-3">
              <summary className="cursor-pointer text-sm font-medium text-brand-700">Edit profile</summary>
              <form key={profile.city} onSubmit={saveProfile} className="mt-3 space-y-3">
                <ProfileFields value={profile} />
                <button className={`${button} w-full`}>Save</button>
              </form>
            </details>
            {note && <p role="status" className="mt-2 text-sm text-stone-600">{note}</p>}
          </div>
        </aside>
      </main>
    </div>
  );
}

export default function Home() {
  const [profile, setProfile] = useState<Profile | null | undefined>(undefined);
  const load = useCallback(() => {
    api("/api/profile").then((d) => setProfile(d.profile)).catch(() => setProfile(null));
  }, []);
  useEffect(load, [load]);

  if (profile === undefined) return <p className="grid min-h-dvh place-items-center text-stone-500">Loading…</p>;
  if (!profile) return <SignIn onDone={load} />;
  return <Genie profile={profile} onProfile={setProfile} onSignOut={() => setProfile(null)} />;
}
