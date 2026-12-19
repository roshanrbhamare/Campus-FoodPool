# Database schema (MongoDB / Mongoose)

All money is stored as **integer paise** (₹1 = 100). Timestamps (`createdAt`, `updatedAt`) are on every collection.

## Collections

### users
| Field | Type | Notes |
|---|---|---|
| name | string | required, ≤80 |
| email | string | unique, lowercase |
| passwordHash | string | bcrypt, `select: false` |
| college | string | campus name, scopes pools |
| hostel | string | hostel/block, used for matching |
| phone | string | optional |
| avatarColor | string | UI only |
| preferences | `{ diet: veg/non-veg/any, cuisines: string[], budgetPerOrder: paise }` | used by Smart Matching and the assistant |
| role | `student` \| `admin` | indexed |
| verification | `{ status: unverified/simulated_verified, verifiedAt }` | **simulated only** |

Indexes: `email` (unique), `{college, hostel}`, `role`.

### restaurants
| Field | Type | Notes |
|---|---|---|
| name, slug (unique), description, image | string | |
| cuisines | string[] | indexed |
| rating, ratingCount, deliveryEstimateMins, costForTwo | number | **demo data** |
| isPureVeg, isActive | boolean | |
| servesCampuses | string[] | |
| source | `demo` \| `swiggy_mcp` | provenance |
| externalId | string | Swiggy restaurant id when imported via MCP |
| menu | embedded `MenuItem[]` | `{ _id, name, description, category, price (paise), isVeg, image, isAvailable, isBestseller }` |

Indexes: `slug` (unique), `cuisines`, text index on `name`, `cuisines`, `menu.name`.

### foodpools
| Field | Type | Notes |
|---|---|---|
| name | string | ≤60 |
| inviteCode | string | unique, 8 chars, unambiguous alphabet |
| creator | ObjectId → users | organizer |
| restaurant | ObjectId → restaurants | |
| campus, location | string | campus from creator; location = pickup hostel/block |
| members | embedded `{ user, joinedAt }[]` | max 20 |
| maxMembers | number | 2–20 |
| targetValue | paise | minimum target order value |
| targetDiscountPercent | number | optional organizer goal |
| currentValue, itemCount | number | cached aggregates, recomputed after every cart change |
| joinDeadline, pickupTime | Date | |
| instructions | string | ≤500 |
| status | `open` \| `locked` \| `ordered` \| `completed` \| `cancelled` | |
| milestones | embedded `{ threshold, label, percentOff, maxDiscount }[]` | snapshot of configured (simulated) offers at creation |
| order | ObjectId → orders | set atomically at checkout |
| cancelledReason | string | |

Indexes: `inviteCode` (unique), `{campus, status, joinDeadline}`, `members.user`, `creator`, `restaurant`, `status`, `joinDeadline`.

### foodpoolitems (shared cart lines)
| Field | Type | Notes |
|---|---|---|
| foodPool | ObjectId → foodpools | indexed |
| user | ObjectId → users | owner of the line |
| menuItemId | ObjectId | embedded menu item id |
| name, isVeg, image | snapshot | |
| quantity | 1–20 | |
| priceSnapshot | paise | price at time of adding (server-side) |
| subtotal | paise | `priceSnapshot × quantity` |
| note | string | ≤140 |

Indexes: `foodPool`, unique `{foodPool, user, menuItemId}` (re-adding merges quantity).

### orders
| Field | Type | Notes |
|---|---|---|
| foodPool | ObjectId | **unique**, the last guard against duplicate checkout |
| restaurant, organizer | ObjectId | |
| participants | ObjectId[] | members with a non-zero contribution; indexed for history |
| items | embedded snapshot of cart lines | immutable after checkout |
| contributions | embedded `{ user, itemCount, foodValue, discountShare, taxShare, deliveryShare, total, soloEstimate, savings, paymentStatus }[]` | |
| pricing | `{ foodValue, discount, tax, deliveryFee, total, soloTotal, savings, milestoneLabel }` | |
| status | `awaiting_payment` \| `placed` \| `preparing` \| `ready` \| `completed` \| `cancelled` | |
| paymentStatus | `pending` \| `partial` \| `paid` \| `failed` | aggregate |
| statusHistory | `{ status, at, note }[]` | timeline |
| pickupPoint, fulfilment | string | |
| mode | `simulated` | always, in the prototype |

### payments
| Field | Type | Notes |
|---|---|---|
| user, order, foodPool | ObjectId | |
| amount | paise | equals the contribution total |
| status | `pending` \| `success` \| `failed` | |
| simulatedTransactionId | string | `SIM-…`, never a real gateway id |
| method | `simulated_upi` \| `simulated_cash` | cash = organizer recorded it |
| attempts | number | |
| settledBy | ObjectId | organizer who recorded cash |

Indexes: unique `{order, user}`, `user`, `order`.

## Embedded vs separate collections

| Decision | Why | Trade-off |
|---|---|---|
| **Menu embedded in restaurant** | Always read together; bounded size; rarely changes | Editing one item rewrites the doc (fine at tens of items). Cart lines snapshot prices, so menu edits never change existing carts. |
| **Members embedded in pool** | ≤20 members; always read with the pool; enables an atomic capacity + deadline + duplicate check in one update | Membership history after leaving is not kept (acceptable for the prototype). |
| **Cart lines in their own collection** | Many members write concurrently; each line has a single owner; frequent per-pool and per-user queries; avoids rewriting a growing pool document | Totals need an aggregate; the pool caches `currentValue`/`itemCount` for fast listing. |
| **Order snapshots items and contributions** | An order is a financial record and must not change if carts or menus change | Some duplication of cart data. |
| **Payments separate** | One per participant, updated independently, unique per (order, user) | Order keeps a denormalised `paymentStatus` per contribution for fast reads. |
| **Milestones snapshotted per pool** | Changing global offer config must not change a live pool's promise | Old pools keep old tiers (intended). |

## Monetary safety

- Integer paise; tax uses basis points with half-up rounding (`bps()`).
- Allocation uses the largest-remainder method (`allocateProportionally`), unit-tested to sum exactly.
- Discount = `min(percentOff × food, maxDiscount)` for the highest milestone reached.
- Totals are recomputed at checkout from stored lines; client totals are never trusted.
