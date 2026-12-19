# Architecture

Campus FoodPool is a single deployable Node.js service (REST API + Socket.IO + static React build) backed by MongoDB. External services are optional and isolated behind adapters, so the app runs fully offline with seeded demo data.

## System diagram

```mermaid
flowchart LR
  subgraph Browser["Student / organizer / admin browser"]
    UI["React 19 + Vite SPA<br/>TanStack Query · Zustand · Tailwind"]
  end

  subgraph Server["Node.js service (Express 5 + TypeScript)"]
    R["REST API /api/*<br/>Zod validation · JWT cookie auth · rate limits"]
    S["Socket.IO<br/>rooms pool:&lt;id&gt;, order:&lt;id&gt;"]
    SV["Services (business logic)<br/>pricing · foodpool · cart · order · analytics · assistant"]
    AD["Swiggy catalogue adapter<br/>mock (Mongo) | MCP (read-only)"]
  end

  DB[("MongoDB<br/>users · restaurants · foodpools<br/>foodpoolitems · orders · payments")]
  MCP["Swiggy Food MCP server<br/>mcp.swiggy.com/food<br/>(optional, OAuth token)"]
  LLM["Gemini API<br/>(optional, GEMINI_API_KEY)"]

  UI -- "HTTPS JSON (cookie)" --> R
  UI <-- "WebSocket: invalidation events" --> S
  R --> SV
  SV --> DB
  SV -- "emit pool/order events" --> S
  SV --> AD
  AD -. "search_restaurants / search_menu" .-> MCP
  SV -. "grounded answer" .-> LLM
```

## Request flow: adding an item to a shared cart

```mermaid
sequenceDiagram
  participant A as Aarav (browser)
  participant API as Express API
  participant Svc as cart.service
  participant DB as MongoDB
  participant WS as Socket.IO room pool:123
  participant P as Priya (browser)
  A->>API: POST /api/foodpools/123/items {menuItemId, quantity}
  API->>API: requireAuth (JWT cookie) + Zod validate
  API->>Svc: addItem(pool, user, input)
  Svc->>DB: load pool (membership, status) + restaurant menu
  Svc->>DB: upsert FoodPoolItem with server price snapshot
  Svc->>DB: recompute pool currentValue / itemCount
  Svc->>WS: emit pool:event {event: cart_updated}
  Svc-->>API: full cart + server-computed pricing
  API-->>A: 201 {success, data: cart}
  WS-->>P: pool:event
  P->>API: GET /api/foodpools/123/cart (refetch)
```

## Layers

| Layer | Location | Responsibility |
|---|---|---|
| Routes | `backend/src/routes/index.ts` | URL map, auth guards, rate limits, validation middleware |
| Controllers | `backend/src/controllers/*` | Translate HTTP to service calls; no business rules |
| Validators | `backend/src/validators/schemas.ts` | Zod schemas; rupees in, paise out |
| Services | `backend/src/services/*` | All business rules: membership, deadlines, capacity, ownership, pricing, checkout, payments |
| Models | `backend/src/models/*` | Mongoose schemas, indexes |
| Realtime | `backend/src/sockets`, `services/realtime.ts` | Room subscription, event emission |
| Integrations | `backend/src/services/swiggy/*`, `assistant.service.ts` | Swiggy MCP adapter, LLM |
| Frontend services | `frontend/src/services/index.ts` | Typed API client |
| Frontend state | TanStack Query (server state), Zustand (`store/ui.ts`: assistant panel, socket status) |

## Key design decisions

1. **Backend is the source of truth for money.** Every total is computed by `pricing.service.ts` from stored cart lines with server-side price snapshots. The client never sends prices. Checkout accepts an optional `expectedTotal` only to detect a stale review (409 `CART_CHANGED`).
2. **Integer paise everywhere.** No floating-point money. Group-level discount, tax and delivery are allocated with the largest-remainder method, so member shares always sum exactly to the group total.
3. **Fair split, never equal split.** Each member pays for their own food; shared amounts are allocated in proportion to each member's food value.
4. **Race-safe state transitions.** Joining uses one atomic `findOneAndUpdate` guarded by status, deadline, non-membership and `$size(members) < maxMembers`. Checkout atomically claims the pool (`status in [open, locked]` and no order yet) and `Order.foodPool` is a unique index. Both are covered by concurrent tests.
5. **Sockets carry signals, not data.** Socket events tell clients to refetch; REST remains authoritative. If the socket disconnects, pages poll every 10 s (`useFallbackInterval`). The header shows Live or Polling.
6. **Lazy deadline enforcement.** Pools past their joining deadline are moved from `open` to `locked` on read (`lockExpiredPools`), and every join re-checks the deadline atomically. No cron job is needed for correctness.
7. **One deployable.** In production Express serves `frontend/dist`, so cookies are same-origin (`SameSite=Lax`, `HttpOnly`, `Secure`) and no CORS setup is needed.
8. **Zero-setup demo.** With no `MONGODB_URI`, the server starts an in-memory MongoDB and seeds it automatically.

## State machines

FoodPool: `open → locked → ordered → completed`, with `open|locked → cancelled`. `open → locked` happens when the organizer closes joining or the deadline passes. Extending the deadline reopens a deadline-locked pool.

Order: `awaiting_payment → placed → preparing → ready → completed`. `awaiting_payment → placed` happens automatically once every contribution is paid (simulated). Later steps are advanced by the organizer (demo control), because the prototype has no live restaurant or delivery feed.

Payment (per participant): `pending → success | failed`, with retry from `failed`.

## Security

- bcrypt password hashes (`select: false`), JWT in an `HttpOnly` cookie (also accepted as a Bearer token for API clients).
- Helmet headers, a 100 kB JSON body limit, per-route rate limits (auth 30/min, assistant 20/min, pools 240/min).
- Authorization in services: member-only cart access, owner-only item increase, organizer-only edit/close/cancel/checkout/status, admin-only analytics/reset/MCP import.
- Secrets (`JWT_SECRET`, `GEMINI_API_KEY`, `SWIGGY_MCP_ACCESS_TOKEN`) are server-only. The frontend has no secrets.
- The assistant renders text safely: no `dangerouslySetInnerHTML`.
