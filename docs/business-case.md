# Campus FoodPool: business case

> **How to read this document.** Figures marked **[M]** were measured in this prototype. Figures marked **[A]** are planning assumptions that have **not** been validated with students, restaurants or Swiggy data. No campus research has been done yet; `primary-research-kit.md` has the survey, interview guide and experiment to replace the assumptions.

## 1. Executive summary

Students in the same hostel often order food separately, from the same few restaurants, around the same times. Each order pays its own delivery fee, misses basket-size offers, and needs its own rider trip to a campus gate. Campus FoodPool lets one student open a time-boxed group order for a restaurant. Hostel-mates join, add their own items to a shared cart, and each pays only for their own food plus a fair share of fees. The group then reaches basket-value milestones they could not reach alone.

For students this means a lower cost per meal. For Swiggy it means fewer, larger orders per drop point, with the coordination work done by the students themselves. The prototype works end to end with simulated offers, payments and delivery, and has a read-only Swiggy MCP adapter. The proposal is a 4-week pilot at IIIT Sri City to measure whether students actually pool.

## 2. Problem

| Who | Pain (hypothesis, to be validated) |
|---|---|
| Student | Delivery and small-order fees are a large share of a ₹150–250 student meal **[A]**. Group ordering today means WhatsApp threads, one person paying, and chasing friends for money. |
| Informal organizer | Collects orders by hand, fronts the full amount, and calculates the split by hand. Mistakes and unpaid shares are common **[A]**. |
| Swiggy / restaurants | Many small orders to the same gate within minutes. Each needs a rider trip and handling, and small baskets have thin margins **[A]**. |

## 3. Target users

- **Primary:** hostel residents at residential campuses with limited food options nearby (initial target IIIT Sri City; then IIT Tirupati, SRM AP, VIT-AP, which are in the demo seed).
- **Personas:** *Organizer Priya* (social, regularly orders for her block); *Joiner Aarav* (price-sensitive, joins when there is a deal nearby); *Admin*: a campus ambassador or Swiggy city ops person watching demand.

## 4. Market opportunity (illustrative)

The sizing below is an **illustrative template, not research**. Replace each input with measured numbers.

| Input | Placeholder [A] | How to measure |
|---|---|---|
| Hostel residents at pilot campus | N | Campus administration |
| Share who order delivery weekly | p₁ | Survey Q3 |
| Orders per ordering student per week | f | Survey Q4, order screenshots |
| Share of orders that could be pooled (same restaurant ±30 min, same block) | p₂ | Pilot data / diary study |

Poolable orders per week = N × p₁ × f × p₂. **No value is claimed until measured.**

## 5. Solution

Implemented in this prototype **[M]**:

- Create a FoodPool: restaurant, pickup point, member cap, target value, join deadline, pickup time, invite link and code.
- Discover and join, with Smart Matching that ranks pools by hostel, block, cuisine, past restaurants, diet, time left and progress.
- Shared cart: each member owns their items; the organizer can only reduce or remove items.
- Per-person breakdown: food + share of discount, tax and delivery, compared with the cost of ordering solo.
- Configurable milestone discounts with a Discount Optimizer (for example, "add ₹164 more to unlock 10% off", plus the menu items that close the gap).
- Organizer checkout, then individual simulated payments, then simulated order tracking.
- AI assistant grounded in live data; admin dashboard showing demand by hostel, restaurant and time.

## 6. Value proposition and worked example

Using the prototype's configured assumptions **[A]** (5% tax, ₹49 delivery, milestones of 5% / 10% / 15% at ₹500 / ₹1000 / ₹1500):

| | Solo (each of 5 students, ₹200 food) | FoodPool (5 × ₹200 = ₹1000) |
|---|---|---|
| Food | ₹200 | ₹1000 |
| Discount | — | −₹100 (10% milestone) |
| Tax 5% | ₹10 | ₹45 |
| Delivery | ₹49 | ₹49 shared |
| **Per student** | **₹259** | **≈ ₹199** |

Saving ≈ ₹60 per student (~23%). **Without any discount** the shared delivery fee alone lowers the per-student cost from ₹259 to ≈ ₹220 (~15%). The concept does not depend on Swiggy funding discounts; milestone offers are an upside lever. These are the formulas in `backend/src/services/pricing.service.ts`, not Swiggy prices.

## 7. Competitive landscape

| Alternative | Gap FoodPool fills |
|---|---|
| WhatsApp group + one person orders | No item ownership, manual split, one person fronts money, no deadline or capacity control |
| Splitwise after the fact | Splits only after payment; doesn't help form the order or reach offers |
| Swiggy/Zomato individual ordering | No group cart across separate accounts or fair fee allocation |
| Mess / canteen | Limited variety and hours; not a substitute for occasional delivery |

## 8. Business model options

1. **Swiggy-native feature (preferred):** no fee to students. Value comes from order consolidation and higher basket value. Optional restaurant-funded group offers.
2. **Restaurant-sponsored milestones:** restaurants fund "₹1000+ group basket = 10% off", much as they fund offers today.
3. **Campus ambassador model:** organizers earn Swiggy credits after N successful pools.

No revenue figures are projected until pilot data exists.

## 9. Why Swiggy

- **Fewer rider trips per gate [A]:** in the example, 5 trips become 1 (the pilot measures orders consolidated per drop).
- **Larger baskets [A]:** pooled ₹1000 versus five ₹200 baskets; above typical small-order thresholds.
- **Demand signal:** the admin dashboard shows demand by hostel and time slot, useful for campus dark-store or restaurant partnerships.
- **Fits MCP today:** one-restaurant pools match the MCP cart model. Discovery already runs on `search_restaurants` / `search_menu` (see `swiggy-mcp-integration.md`).

## 10. KPIs

| KPI | Definition | Pilot target [A] | Source in app |
|---|---|---|---|
| Pool formation rate | pools reaching checkout ÷ pools created | ≥ 50% | Admin dashboard: pools by status |
| Avg members per completed pool | | ≥ 3 | Dashboard KPI |
| Avg basket value | order total, completed pools | ≥ ₹800 | Dashboard KPI |
| Savings per student | Σ savings ÷ member-orders | ≥ ₹40 | Order contributions |
| Payment completion | paid contributions ÷ due within 15 min | ≥ 90% | Payments chart |
| Repeat joiners (W2+) | students joining ≥ 2 pools | ≥ 30% | Orders history |
| Organizer NPS | post-pilot survey | ≥ 30 | Research kit |
| Orders per drop point | orders consolidated per gate per hour | Measure baseline first | Pilot ops log |

The current dashboard values come from **seeded demo data** and are labelled as such in the UI **[M]**.

## 11. Pilot: IIIT Sri City (4 weeks)

| Week | Activity |
|---|---|
| 0 | Run the survey (n ≥ 100) and 8–10 interviews; recruit 2–3 organizers per hostel block; agree pickup points with hostel wardens |
| 1 | Soft launch in 2 blocks; pools placed by organizers on their own Swiggy accounts with the FoodPool split ledger (no integration needed) |
| 2–3 | Open to all blocks; A/B test milestone messaging (optimizer on vs off) |
| 4 | Analyse KPIs; interviews with organizers and drop-outs; go/no-go |

Go criteria **[A]**: formation rate ≥ 50%, ≥ 3 members per pool, payment completion ≥ 90%, and no material increase in delivery complaints.

## 12. Costs (prototype → pilot)

| Item | Estimate [A] |
|---|---|
| Hosting (Render free/starter + MongoDB Atlas M0) | ₹0 – ₹1,000 / month |
| Gemini API for the assistant (optional; rules mode is free) | Low; capped by a per-user rate limit |
| Organizer incentives | e.g. ₹50 credit per completed pool × ~100 pools = ₹5,000 |
| Team time | 2 students part-time for 4 weeks |

## 13. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Members don't pay their share | Organizer checkout happens before money moves; per-member payment status; a reputation signal (future) |
| Order ready but people miss pickup | Fixed pickup points + pickup time; organizer "collected" step |
| Food safety / liability for shared delivery | Items stay individually packed by the restaurant; app labels per member |
| Low density on small campuses | Start with the densest hostels; cross-block pools allowed |
| Swiggy MCP has no multi-payer group cart | Phase 1: organizer places on own account. Phase 2: native group-order API (partnership ask) |
| Over-promising savings | Every price assumption is shown on screen; offers labelled "simulated" |

## 14. Validation plan

See `primary-research-kit.md`: a 15-question survey, a 30-minute interview guide, and a 2-week Wizard-of-Oz experiment. The experiment gives the first measured values for p₁, f and p₂ (section 4) and the KPIs in section 10.

## 15. Roadmap

| Phase | Scope |
|---|---|
| Now (prototype) | Full flow with simulated offers, payments and tracking; read-only Swiggy MCP discovery |
| Pilot | Real pools at IIIT Sri City; organizer places the order manually or via MCP `update_food_cart` → `place_food_order` with explicit confirmation |
| Partner | Native group-order API with per-member payment links; real restaurant-funded milestones via `fetch_food_coupons` / `apply_food_coupon` |
| Scale | Multi-campus, campus ambassadors, demand forecasting by hostel × time slot |
