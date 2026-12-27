# Architecture

One Next.js app holds the web UI, REST API, MCP server and agent.

```mermaid
flowchart LR
  UI[Genie web chat] --> Chat["/api/chat (agent)"]
  Chat -->|MCP, in process| MCP[MCP tools]
  Ext[Claude, Cursor, Inspector] -->|"/mcp + bearer token"| MCP
  REST[REST API] --> S[Services and guardrails]
  MCP --> S
  S --> DB[(Neon Postgres)]
```

Genie and external assistants call the same MCP tools, and every path ends in the same services,
so a safety rule cannot be skipped by choosing a different client.

## Data model

`users`, `profiles`, `api_tokens` (hash only), `restaurants`, `dishes`, `carts` (one per user),
`cart_items`, `confirmations`, `orders`, `group_orders`, `group_items`. The user id comes from the token or cookie, never from tool input.

## Why the confirmation id lives in code

A prompt can be ignored or overridden, so `place_order` checks in one database transaction that the id:
belongs to this user, is unused, has not expired (5 minutes), and matches a hash of the current cart
(dishes, quantities, prices). Diet, allergens, open status and city are checked again.
Above ₹2,000 it also needs `confirm_high_value`.

A valid id proves a preview happened, not that a person agreed. For Genie, `src/lib/agent/guards.ts`
also requires that the preview was made in an earlier turn and that the latest message is a clear yes
(two in a row above ₹2,000). External assistants are responsible for asking their own user.

## Ask or act

Genie asks one question only when there is nothing to search for or change
("something nice", "make it two" with an empty cart). Otherwise it acts and shows a preview,
which the user can correct before anything is ordered. This part is model judgement, measured by the evals.

## Guardrails

- One `checkDish` function filters search and menus and blocks cart, preview and order.
- Allergens and spending or time limits said in chat are picked up in code and added to tool calls.
- Restaurant descriptions are never returned by any tool. Names are cleaned and length-limited.

## Group orders

The host picks a restaurant and shares a random code. Each person adds dishes while signed in to their own
account, so each dish is checked against that person's diet and allergies, when added and again when ordering.
Only the host can order. It uses the same kind of one-time confirmation id, tied to a hash of everyone's items,
so a change after the review forces a new review. Group orders are in the web app and REST API, not in MCP,
which keeps the eight MCP tools and Genie unchanged.

## Near me

The browser asks permission for the device's position. It becomes the delivery point (nearest supported city,
within 50 km), so search and ETA use it. The restaurants are dataset or demo data, not live shop listings.
Saving the profile form moves the delivery point back to the city centre.

## Order simulator

Status is worked out from the time since the order was placed (30 seconds per stage),
so no background worker is needed on serverless hosting.

## Limitations

- Delivery location is the city centre unless "Near me" is used, and ETA assumes 25 km/h in a straight line.
- Open or closed comes from `is_open`; `open_hours` is not enforced.
- Chat phrases are matched with patterns, mainly English and simple Hinglish. Allergies in the profile are always enforced.
- Chat history lives in the browser and is lost on reload.
- No rate limiting on sign-up or the eval token route.
