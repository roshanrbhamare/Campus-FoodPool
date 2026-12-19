# REST API

Base URL: `/api`. JSON in and out. Auth uses the `fp_token` HTTP-only cookie set by login/register, or an `Authorization: Bearer <token>` header (for API clients and tests).

**Money:** request bodies use **rupees** (`targetValue: 1000`); every response amount is **paise** (`100000`).

## Response envelope

```json
{ "success": true, "data": { }, "meta": { "page": 1, "limit": 12, "total": 40, "totalPages": 4 } }
{ "success": false, "error": { "code": "POOL_FULL", "message": "This FoodPool is full", "details": [] } }
```

| Status | When |
|---|---|
| 400 `BAD_REQUEST` | validation failed (`details[]` has `{field, message}`) or a business rule such as an empty cart |
| 401 `UNAUTHORIZED` | no or expired session |
| 403 `FORBIDDEN` | not a member, not the owner, not the organizer, not an admin, or a different campus |
| 404 `NOT_FOUND` | unknown id or invite |
| 409 | state conflict: `ALREADY_MEMBER`, `POOL_FULL`, `DEADLINE_PASSED`, `POOL_CLOSED`, `CART_LOCKED`, `ITEM_UNAVAILABLE`, `CART_CHANGED`, `ALREADY_CHECKED_OUT`, `ALREADY_PAID`, `PAYMENTS_CLOSED`, `PAYMENT_PENDING`, `ORDER_FINAL`, `EMAIL_TAKEN` |
| 429 `RATE_LIMITED` | too many requests |

## Auth

| Method | Path | Body | Notes |
|---|---|---|---|
| POST | `/auth/register` | `{name, email, password(≥8), college, hostel, phone?}` | 201, sets cookie |
| POST | `/auth/login` | `{email, password}` | sets cookie |
| POST | `/auth/demo-login` | `{persona: student\|organizer\|friend\|admin}` | only when `DEMO_MODE=true` |
| POST | `/auth/logout` | | clears cookie |
| GET | `/auth/me` | | current profile |
| PATCH | `/auth/me` | `{name?, hostel?, phone?, preferences?: {diet?, cuisines?, budgetPerOrder? (₹)}}` | |
| POST | `/auth/me/verify` | | **simulated** student verification (academic email domain check) |

## Meta

| GET | `/meta` | Campuses and locations, configured (simulated) milestones, pricing assumptions, disclaimers, assistant/catalogue mode |
|---|---|---|
| GET | `/health` | Liveness |

## Restaurants

| Method | Path | Query | Notes |
|---|---|---|---|
| GET | `/restaurants` | `q, cuisine, veg=true, sort=rating\|delivery\|cost, page, limit≤50` | `meta.cuisines` lists filters |
| GET | `/restaurants/:id` | | id or slug; includes `menu` grouped by category |
| GET | `/restaurants/:id/menu` | | menu only |

## FoodPools

| Method | Path | Who | Body / query |
|---|---|---|---|
| POST | `/foodpools` | student | `{name, restaurantId, location, maxMembers 2–20, targetValue ₹100–20000, targetDiscountPercent?, joinDeadline (≥5 min, ≤48 h), pickupTime (> deadline), instructions?}` → 201 pool with `inviteCode` |
| GET | `/foodpools` | campus | `scope=open\|active\|mine\|completed\|all, restaurantId, location, maxMinutesLeft, minProgress (0–100), q, sort=deadline\|progress\|newest, page, limit` |
| GET | `/foodpools/recommended` | student | Smart Matching: `[{pool, score, reasons[], headline}]` |
| GET | `/foodpools/invite/:code` | any | resolves an invite code |
| GET | `/foodpools/:id` | any | pool with `viewer {isMember, isOrganizer, canEditCart}`, `joinable`, `spotsLeft` |
| PATCH | `/foodpools/:id` | organizer | any create field except restaurant; `maxMembers` ≥ current members |
| POST | `/foodpools/:id/join` | student | atomic: same campus, `open`, before deadline, not full, not already a member |
| POST | `/foodpools/:id/leave` | member (not organizer) | removes the member's items; only before checkout |
| POST | `/foodpools/:id/close` | organizer | `open → locked` (stop joining) |
| POST | `/foodpools/:id/cancel` | organizer | `{reason?}`; only `open`/`locked` |

## Shared cart

| Method | Path | Who | Notes |
|---|---|---|---|
| GET | `/foodpools/:id/cart` | member/admin | `{lines[], participants[] (per-member breakdown + items), pricing, optimizer {message, suggestions[]}, me}` |
| POST | `/foodpools/:id/items` | member | `{menuItemId, quantity 1–20, note?}`. Price comes from the server menu. Re-adding merges quantity. |
| PATCH | `/foodpools/:id/items/:itemId` | owner, or organizer (decrease only) | `{quantity?, note?}` |
| DELETE | `/foodpools/:id/items/:itemId` | owner or organizer | |

Cart edits return 409 `CART_LOCKED` once the pool is `ordered`, `completed` or `cancelled`.

### `pricing` object
`foodValue, itemCount, discount, tax, deliveryFee, total, soloTotal, savings, targetValue, progressPercent, amountToTarget, currentMilestone, nextMilestone, amountToNextMilestone, milestones[{…, reached}], assumptions[]`

### `participants[]`
`userId, name, isOrganizer, isMe, itemCount, foodValue, discountShare, taxShare, deliveryShare, total, soloEstimate, savings, items[]`. Member totals always sum exactly to `pricing.total`.

## Checkout, orders and payments

| Method | Path | Who | Notes |
|---|---|---|---|
| POST | `/foodpools/:id/checkout` | organizer | `{expectedTotal? (paise)}`. Recomputes server-side, atomically claims the pool, creates an Order snapshot and one pending Payment per contributing member. 409 `ALREADY_CHECKED_OUT` on repeats or concurrent clicks; 409 `CART_CHANGED` if `expectedTotal` is stale. |
| GET | `/orders/history` | student | `page, limit` → my orders with `myTotal, mySavings, myItems, myPaymentStatus` |
| GET | `/orders/:id` | participant/organizer/admin | order, contributions with payments, `timeline[]`, `viewer` |
| POST | `/orders/:id/payment/simulate` | participant; organizer for others | `{outcome: success\|failure, forUserId?}`. **Simulated.** When all contributions succeed the order moves to `placed`. |
| POST | `/orders/:id/status` | organizer/admin | `{status?}`. Advances one step: `placed → preparing → ready → completed`. Blocked (409 `PAYMENT_PENDING`) until fully paid. |

## Assistant

`POST /assistant/chat` `{message, poolId?}` → `{answer, mode: llm|rules, intent, actions[{label, href}]}`. Intents: recommend, budget, contribution, gap, restaurants, help. Facts come from the database. Gemini is used only to phrase them when `GEMINI_API_KEY` is set.

## Swiggy integration

| Method | Path | Who | Notes |
|---|---|---|---|
| GET | `/integrations/swiggy/status` | any | provider, configured/connected, tools discovered via `tools/list`, tools used |
| GET | `/integrations/swiggy/search?q=` | any | live `search_restaurants` (MCP mode only) |
| POST | `/integrations/swiggy/import` | admin | `{externalId, name, cuisines?}`: imports dishes from `search_menu` into the local catalogue |

## Admin

| GET | `/admin/dashboard?days=7..90` | KPIs, pools by status, top restaurants, daily activity, hostel demand, payments, recent pools |
|---|---|---|
| POST | `/admin/demo/reset` | Wipes and reseeds the demo (`DEMO_MODE=true`) |

## Socket.IO

Path `/socket.io`; auth from the `fp_token` cookie or `auth.token`.

| Client → server | Payload |
|---|---|
| `pool:subscribe` | `poolId`, ack `{ok}` |
| `pool:unsubscribe` | `poolId` |
| `order:subscribe` | `orderId` |

| Server → client | Payload |
|---|---|
| `pool:event` | `{poolId, event: cart_updated\|member_joined\|member_left\|pool_updated\|order_updated, userId?, name?, orderId?, at}` |
| `order:event` | `{orderId, status?, type?, at}` |

Events are invalidation signals. Clients refetch over REST.
