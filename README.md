# Twiggy Genie

Order food from any AI assistant over MCP, or from Twiggy's own chat.

- **Live app:** https://twiggy-genie-tau-sepia.vercel.app
- **MCP endpoint:** https://twiggy-genie-tau-sepia.vercel.app/mcp (Streamable HTTP, bearer token)

## Get a test token

```bash
curl -X POST https://twiggy-genie-tau-sepia.vercel.app/api/eval/token \
  -H "Content-Type: application/json" \
  -d '{"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":500}'
```

This creates a fresh user with that profile and returns `{"token":"twg_..."}`.
In MCP Inspector, add a Streamable HTTP server with the header `Authorization: Bearer <token>`.

## Tools

`search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, `cancel_order`.

## REST API

Signed in by session cookie, or the same bearer token.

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

## Features

Streaming chat with a visible tool trace, live cart, live order status, recent-order memory ("my usual"),
voice input and replies (browser dependent), and Hinglish requests.

## Run locally

Needs Node 22.12+ and a Postgres database on Neon.

```bash
npm install
```

Create `.env.local`:

```
DATABASE_URL=
JWT_SECRET=
GOOGLE_GENERATIVE_AI_API_KEY=
MODEL_ID=gemini-3.5-flash-lite
```

```bash
npx drizzle-kit push
npx tsx --env-file=.env.local scripts/seed.ts
npx tsx --env-file=.env.local scripts/add-cities.ts  # demo data for the other cities
npm run dev
```

## Tests and evals

```bash
npm test       # guardrails, MCP flow, agent flow with a stand-in model
npm run eval   # 25 sample intents with the real model; writes EVAL.md
```

Results: see [EVAL.md](EVAL.md). Design: see [ARCHITECTURE.md](ARCHITECTURE.md).

## Cities

The contest dataset covers Bengaluru, Mumbai, Delhi, Hyderabad, Chennai and Pune. I added main cities from every other state and union territory. Their restaurants and dishes are demo data copied from the Bengaluru set, not real restaurants in those places.
