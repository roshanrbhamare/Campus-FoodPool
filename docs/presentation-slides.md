# Campus FoodPool: 5-slide deck

Speaker notes are under each slide. Numbers marked *(assumption)* come from the prototype's configured pricing, not research.

---

## Slide 1: The problem

**Hostel students order alone, from the same restaurants, at the same time.**

- Every ₹200 order carries its own ₹49 delivery fee *(assumption)*
- Group orders today = WhatsApp + one person paying + chasing friends for money
- Five orders to one hostel gate means up to five rider trips

*Notes:* Open with the 10 pm hostel scene. Be clear that we have not surveyed students yet; slide 5 shows how we will.

---

## Slide 2: The solution, Campus FoodPool

**A time-boxed shared cart for your hostel.**

1. Priya opens "Friday Night Feast": Slice Republic, Block A gate, 6 seats, closes 9:30 pm
2. Smart Matching shows it to Aarav: "You and 2 other students in Block A are ordering from Slice Republic"
3. Everyone adds their **own** items; the cart shows each person's share
4. Group reaches the ₹1000 milestone → discount applies
5. Priya checks out → everyone pays their share → tracked to the gate

*Notes:* Live demo here (see `demo-script.md`).

---

## Slide 3: Fair maths, real savings

| | Solo | FoodPool (5 × ₹200) |
|---|---|---|
| Per student | ₹259 | ≈ ₹199 |

- Saving ≈ 23% with a 10% milestone; ≈ 15% from shared delivery alone *(assumption)*
- Discount, tax and delivery split **proportionally**, never equally; shares always add up to the bill
- Discount Optimizer: "Add ₹164 more to unlock 10% off", and suggests the items that close the gap

*Notes:* Stress fairness: a student ordering a ₹90 drink doesn't pay the same delivery share as someone ordering ₹400.

---

## Slide 4: Built and Swiggy-ready

- Full-stack prototype: React + Node + MongoDB + Socket.IO; 39 automated tests (race-safe joins and checkout)
- AI assistant grounded in live pool data (Gemini when configured, rule-based otherwise)
- Admin dashboard: demand by hostel, restaurant and hour
- **Swiggy MCP:** read-only `search_restaurants` and `search_menu` adapter with a mock fallback. One restaurant per pool matches the MCP cart model.
- Clearly simulated: offers, payments, delivery

*Notes:* Be explicit about what's simulated. The ordering path (`update_food_cart` → `place_food_order`) is designed but not called, because it places real orders.

---

## Slide 5: Pilot at IIIT Sri City

| Week | Plan |
|---|---|
| 0 | Survey (n ≥ 100) + 10 interviews; recruit organizers per block |
| 1 | Soft launch, 2 hostel blocks |
| 2–3 | All blocks; A/B test optimizer messaging |
| 4 | Go / no-go |

**Success = ≥ 50% of pools reach checkout, ≥ 3 members per pool, ≥ 90% of members pay.**

**Ask:** Builders Club MCP access + one restaurant partner willing to fund a group milestone.
