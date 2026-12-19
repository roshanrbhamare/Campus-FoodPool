# Campus FoodPool

**Pool your hostel's food orders, split the bill fairly, unlock group savings.** Built for Swiggy Food for Thought 2.0.

A student opens a time-boxed FoodPool for one restaurant. Hostel-mates join, add their *own* items to a shared cart, and each pays only for their food plus a proportional share of tax and one shared delivery fee, minus any group milestone discount.

> ⚠️ **Prototype.** Group discounts, payments and delivery tracking are **simulated** and labelled so in the UI. No real payment details are collected. Swiggy integration is a read-only MCP adapter that is off by default (see [docs/swiggy-mcp-integration.md](docs/swiggy-mcp-integration.md)).

## Quick start

Requirements: Node 22+ and npm. MongoDB is optional: with no `MONGODB_URI`, an in-memory MongoDB starts and auto-seeds. The first run downloads a MongoDB binary (~600 MB) into `backend/node_modules/.cache`.

```powershell
npm install
npm run install:all
npm run dev
```

Open http://localhost:5173 and click a demo persona. The API runs on http://localhost:4000/api.

`backend/.env` is optional; copy `backend/.env.example` to change settings.

### Demo accounts (password `Demo@1234`)

| Persona | Email | Use it to |
|---|---|---|
| Student | aarav@iiits.in | Smart Match, join, add items, pay |
| Organizer | priya@iiits.in | Edit/close pools, checkout, advance order status |
| Friend | rohan@iiits.in | Second window for the real-time demo |
| Admin | admin@campusfoodpool.demo | Analytics dashboard, Swiggy MCP status, **Reset demo** |

## Scripts (root)

| Command | What it does |
|---|---|
| `npm run dev` | API (tsx watch) + web (Vite) together |
| `npm test` | Backend Vitest + Supertest suite |
| `npm run typecheck` | Backend + frontend type checks |
| `npm run build` | Production frontend build + compiled backend |
| `npm start` | Serve API **and** built frontend from one Node process |
| `npm run seed` | Reseed a real MongoDB (`MONGODB_URI` required) |

## Environment variables (`backend/.env`)

| Variable | Default | Notes |
|---|---|---|
| `PORT` | 4000 | |
| `MONGODB_URI` | *(empty)* | Empty = in-memory DB (resets on restart). Use MongoDB Atlas in production. |
| `JWT_SECRET` | dev value | **Must** be set in production (the server refuses the default) |
| `CLIENT_ORIGIN` | http://localhost:5173 | CORS / Socket.IO origin |
| `DEMO_MODE` | true | Enables demo login and reset |
| `AUTO_SEED` | true | Seeds an empty database on start |
| `GEMINI_API_KEY` | *(empty)* | Optional. If set, the assistant phrases answers with Gemini; otherwise deterministic rules. Server-side only. |
| `GEMINI_MODEL` | gemini-helium | |
| `SWIGGY_PROVIDER` | mock | `mcp` to enable the live read-only adapter |
| `SWIGGY_MCP_URL` / `SWIGGY_MCP_ACCESS_TOKEN` | | Swiggy Builders Club credentials (OAuth access token). Server-side only. |
| `SWIGGY_DEFAULT_LAT` / `_LNG` | 13.5550 / 80.0240 | Search coordinates (IIIT Sri City) |

## Deploying (Render + MongoDB Atlas)

1. Create a free Atlas cluster and database user; allow Render's egress IPs (or 0.0.0.0/0 for a demo).
2. Push this repo to GitHub → Render → **New Blueprint** → it reads `render.yaml`.
3. Set `MONGODB_URI` and `CLIENT_ORIGIN` (your Render URL). `JWT_SECRET` is generated.
4. The first boot seeds demo data if the DB is empty. Health check: `/api/health`.

One web service serves both the API and the built SPA, so cookies and WebSockets share an origin.

## Project layout

```
backend/   Express 5 + TypeScript API, Mongoose models, Socket.IO, seed, tests
frontend/  React 19 + Vite + Tailwind v4 + TanStack Query + Zustand + Recharts
docs/      architecture, API, schema, MCP, business case, slides, research kit, demo script
```

## Documentation

- [Architecture](docs/architecture.md) · [API](docs/api-documentation.md) · [Database schema](docs/database-schema.md)
- [Swiggy MCP integration](docs/swiggy-mcp-integration.md) · [Implementation plan and progress](docs/implementation-plan.md)
- [Business case](docs/business-case.md) · [5-slide deck](docs/presentation-slides.md) · [Primary research kit](docs/primary-research-kit.md) · [Demo script](docs/demo-script.md)

## Status

### Works end to end
Sign-up/login/logout and profile (JWT httpOnly cookie) · create, discover and filter, join by link or code (race-safe) · shared cart with ownership rules · proportional per-person contributions that sum exactly · milestones + Discount Optimizer · Smart Matching · organizer controls (edit, close, reduce items, cancel) · idempotent checkout · per-member payments · 5-step tracking · order history · real-time updates with a polling fallback · AI assistant · admin analytics · demo reset.

### Simulated
Group milestone discounts, tax and delivery fees (configurable in `backend/src/config/pricing.ts`) · UPI/cash payments · order preparation and delivery status · student verification (email domain check) · restaurant catalogue, ratings and images (seed data; Unsplash photos).

### Needs external credentials
- `GEMINI_API_KEY` for LLM phrasing in the assistant (rules mode works without it).
- Swiggy Builders Club access for `SWIGGY_PROVIDER=mcp`. The adapter is written against the published tool reference but **has not been run against the live server**.
- MongoDB Atlas for persistent data.

### Tested
39 automated tests (`npm test`): pricing maths and rounding; auth; pool create, join and leave, including concurrent joins to the last seat, deadline and campus checks; cart ownership and organizer reduce-only; checkout, including concurrent double-checkout and a stale-total check; failed-then-successful payment; status permissions; seed integrity and the admin dashboard. Manual browser walkthrough on desktop and mobile widths.

### Needs campus validation
Whether students actually pool, how long they'll wait, pickup-point logistics, payment follow-through, and real savings against Swiggy prices. See [docs/primary-research-kit.md](docs/primary-research-kit.md). **No research findings are claimed.**

### Known limitations
- No real ordering via Swiggy MCP (`update_food_cart` / `place_food_order` place real orders; they are designed for in the docs but not called). `get_restaurant_menu` isn't used because its input schema wasn't verified.
- No email/OTP verification or password reset.
- Images are hot-linked from Unsplash.
- The main JS chunk is ~530 kB (pages are lazy-loaded, but vendor libraries are not split further).
- The in-memory DB resets on restart; demo deadlines are relative to seed time (use **Reset demo**).
