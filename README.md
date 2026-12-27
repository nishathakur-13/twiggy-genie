<div align="center">

<img src="https://capsule-render.vercel.app/api?type=waving&color=0:ff512f,50:ff6b35,100:f7b733&height=230&section=header&text=%F0%9F%A7%9E%20Twiggy%20Genie&fontSize=58&fontColor=ffffff&fontAlignY=36&desc=Your%20food%20wish%2C%20granted%20from%20any%20AI%20assistant&descSize=19&descAlignY=58&animation=fadeIn" width="100%" alt="Twiggy Genie: your food wish, granted from any AI assistant" />

<a href="https://twiggy-genie-tau-sepia.vercel.app">
  <img src="https://readme-typing-svg.demolab.com?font=Fira+Code&weight=600&size=21&duration=2800&pause=900&color=FF6B35&center=true&vCenter=true&width=600&lines=%22Order+my+usual%22+%F0%9F%94%81;Search.+Add+to+cart.+Track.+%F0%9F%9B%92;Hinglish+requests+welcome+%F0%9F%87%AE%F0%9F%87%B3" alt="Order my usual. Search, add to cart, track. Hinglish requests welcome." />
</a>

Order food over **MCP** from your favourite AI assistant, or from Twiggy's own chat.

<a href="https://twiggy-genie-tau-sepia.vercel.app"><img src="https://img.shields.io/badge/🚀_TRY_THE_LIVE_APP-ff6b35?style=for-the-badge" height="42" alt="Try the live app" /></a>

<br/><br/>

![MCP](https://img.shields.io/badge/MCP-Streamable_HTTP-6f42c1?style=for-the-badge)
![Node](https://img.shields.io/badge/Node-22.12%2B-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![Postgres](https://img.shields.io/badge/Postgres-Neon-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)
![Gemini](https://img.shields.io/badge/Model-Gemini-8E75B2?style=for-the-badge&logo=googlegemini&logoColor=white)
![Vercel](https://img.shields.io/badge/Deployed_on-Vercel-000000?style=for-the-badge&logo=vercel)

**[✨ Features](#-features)** &nbsp;·&nbsp; **[⚡ Quick Start](#-try-it-in-60-seconds)** &nbsp;·&nbsp; **[🧰 Tools](#-mcp-tools)** &nbsp;·&nbsp; **[🌐 REST API](#-rest-api)** &nbsp;·&nbsp; **[💻 Run Locally](#-run-locally)** &nbsp;·&nbsp; **[🧪 Tests](#-tests-and-evals)**

</div>

---

## ✨ Features

| | |
|---|---|
| 💬 **Streaming chat** with a visible tool trace | 🛒 **Live cart** |
| 📡 **Live order status** | 🔁 **Order memory** ("my usual") |
| 🎙️ **Voice input and replies** (browser dependent) | 🇮🇳 **Hinglish** requests |
| 👥 **Group orders** with an invite link and bill split | 🛡️ Each person's diet and allergies checked |

## 🔄 How an order flows

```mermaid
flowchart LR
    A[🔍 search_restaurants] --> B[📖 get_menu]
    B --> C[➕ add_to_cart]
    C --> D[🛒 view_cart]
    D --> E[🧾 preview_order]
    E --> F[✅ place_order]
    F --> G[📍 track_order]
    F --> H[❌ cancel_order]
```

## ⚡ Try it in 60 seconds

| | |
|---|---|
| 🌐 **Live app** | https://twiggy-genie-tau-sepia.vercel.app |
| 🔌 **MCP endpoint** | `https://twiggy-genie-tau-sepia.vercel.app/mcp` |
| 🔐 **Transport / Auth** | Streamable HTTP, bearer token |

**1. Get a test token**

```bash
curl -X POST https://twiggy-genie-tau-sepia.vercel.app/api/eval/token \
  -H "Content-Type: application/json" \
  -d '{"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":500}'
```

This creates a fresh user with that profile and returns:

```json
{ "token": "twg_..." }
```

**2. Connect with MCP Inspector**

Add a **Streamable HTTP** server with this header:

```
Authorization: Bearer <token>
```

## 🧰 MCP Tools

| Tool | What it's for |
|---|---|
| `search_restaurants` | Find restaurants |
| `get_menu` | Browse a menu |
| `add_to_cart` | Add items |
| `view_cart` | Check the cart |
| `preview_order` | Review before ordering |
| `place_order` | Place the order |
| `track_order` | Follow its status |
| `cancel_order` | Cancel it |

## 🌐 REST API

> 🔑 Sign in with a **session cookie** or the same **bearer token**.

| Route | Purpose |
|---|---|
| `POST /api/auth/signup`, `/login`, `/logout` | Accounts |
| `GET, PUT /api/profile` | Address, diet, allergies, budget |
| `GET /api/restaurants` | Search: `cuisine`, `query`, `veg_only`, `max_price`, `min_rating`, `max_eta_minutes` |
| `GET /api/restaurants/:id` | Menu |
| `GET, POST /api/cart` | View and change the cart |
| `POST /api/orders/preview` | Get a confirmation id |
| `GET, POST /api/orders` | List or place orders |
| `GET, DELETE /api/orders/:id` | Track or cancel |
| `GET /api/orders/stream` | Live status (server-sent events) |
| `POST /api/nearby` | Use device location as delivery point; list closest restaurants |
| `POST /api/group`, `GET /api/group/:code` | Start and view a group order |
| `POST /api/group/:code/items`, `/preview`, `/place` | Add dishes, review, place (host only) |

## 💻 Run Locally

**Prerequisites:** Node 22.12+ and a Postgres database on [Neon](https://neon.tech).

**1. Install**

```bash
npm install
```

**2. Create `.env.local`**

```env
DATABASE_URL=
JWT_SECRET=
GOOGLE_GENERATIVE_AI_API_KEY=
MODEL_ID=gemini-3.5-flash-lite
```

**3. Set up the database and start**

```bash
npx drizzle-kit push
npx tsx --env-file=.env.local scripts/seed.ts
npx tsx --env-file=.env.local scripts/add-cities.ts  # demo data for the other cities
npm run dev
```

Cities outside the contest dataset use demo data copied from the Bengaluru set, not real restaurants.

## 🧪 Tests and Evals

```bash
npm test       # guardrails, MCP flow, agent flow with a stand-in model
npm run eval   # 25 sample intents with the real model; writes EVAL.md
```

**Latest eval run** (25 sample intents, `gemini-3.5-flash-lite`):

| Metric | Result |
|---|---|
| Task success | 22/25 |
| Constraint violations | 0 |
| Average tool calls | 3.4 |
| Average time per task | 10.0 s |
| Tokens (input / output) | 252,950 / 3,651 |
| Cost | ₹0 (free tier) |

This run was made before restaurant name search, group orders and "Near me" were added. [EVAL.md](EVAL.md) explains the three failures.

📊 **Results:** [EVAL.md](EVAL.md)  |  🏗️ **Design:** [ARCHITECTURE.md](ARCHITECTURE.md)

---

<div align="center">

**Made with 🍕 and a little genie magic**

</div>
