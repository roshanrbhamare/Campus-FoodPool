# Implementation plan and progress

Status as of 17 Dec 2026: **all phases complete** for the prototype scope. Items marked ⏭ are deliberately left for a partner pilot.

## Assumptions made while building

- A "campus" is a fixed list (`backend/src/seed/data.ts` → `CAMPUSES`). Pools are scoped to the creator's college; other campuses get 403.
- Pickup is at a campus location (hostel gate, academic block) chosen from that list, not a free-form address.
- One FoodPool = one restaurant. This matches Swiggy MCP's one-restaurant-per-cart rule.
- Milestone discounts, taxes (5%) and delivery fees (₹49) are **configurable assumptions** (`backend/src/config/pricing.ts`), not Swiggy prices.
- Payments and delivery tracking are simulated. No real payment credentials are ever collected.
- Student verification is simulated (academic email domain check).

## Phases

| # | Phase | Deliverables | Status |
|---|---|---|---|
| 0 | Environment inspection | Empty folder; Node 22 + npm; no Mongo installed → mongodb-memory-server fallback; no Swiggy MCP connected → read public docs | ✅ |
| 1 | Backend foundation | Express 5 + TS, Zod env, error envelope, JWT cookie auth, Mongo models, indexes | ✅ |
| 2 | Pricing engine | Paise integer maths, milestones, largest-remainder allocation, per-member savings | ✅ 12 unit tests |
| 3 | FoodPool lifecycle | Create, list/filter, invite, join (atomic), leave, edit, close, cancel, auto-lock at deadline | ✅ |
| 4 | Shared cart | Add/merge/update/remove with ownership rules, organizer reduce-only, cart lock after checkout, optimizer | ✅ |
| 5 | Checkout, payments, tracking | Organizer checkout (idempotent via atomic claim + unique index), per-member simulated payments, sequential status machine | ✅ |
| 6 | Real-time | Socket.IO rooms, invalidation events, 10 s polling fallback, Live/Polling indicator | ✅ |
| 7 | Differentiators | Smart Matching score, Discount Optimizer, AI Assistant (Gemini when keyed, rules otherwise) | ✅ |
| 8 | Swiggy MCP adapter | Read-only `search_restaurants` / `search_menu`, `tools/list` status, admin import; mock fallback | ✅ (live calls untested: no credentials) |
| 9 | Seed + demo | 11 restaurants, ~62 items, 17 students, 7 live pools, 26 completed + 2 cancelled, in-progress orders, demo personas, reset | ✅ |
| 10 | Frontend | 17 pages, responsive, loading/empty/error states, form validation, admin charts | ✅ |
| 11 | Tests | 39 Vitest + Supertest tests (races, permissions, maths) | ✅ 39/39 |
| 12 | Docs + deliverables | Architecture, API, schema, MCP, business case, slides, research kit, demo script, README, Render blueprint | ✅ |
| ⏭ | Partner pilot work | Real OAuth to Swiggy MCP, organizer-account `place_food_order`, real payment gateway, email OTP verification | Needs credentials / partnership |

## Verification log

- `npm --prefix backend run typecheck`: clean
- `npm --prefix backend test`: 39 passed (5 files)
- `npm --prefix frontend run build`: clean (`tsc` + `vite build`; one bundle-size warning, ~530 kB main chunk)
- Browser walkthrough (desktop + 375 px mobile): demo login → smart match → join → add items → contribution split → organizer checkout → simulated payment → status timeline → admin charts → assistant
- Socket check: a second client received `cart_updated` when another member added an item

## Next steps

1. `npm run install:all && npm run dev`, then open http://localhost:5173 and click a demo persona.
2. Next candidate work: vendor chunk splitting (bundle size), Playwright E2E, email OTP, Swiggy OAuth handshake once Builders Club access is granted.
