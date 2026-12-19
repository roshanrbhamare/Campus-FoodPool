# Primary research kit

No campus research has been done yet. This kit is ready to run at IIIT Sri City before and during the pilot. Results replace the **[A]** assumptions in `business-case.md`.

## Ethics and consent

- Voluntary, anonymous by default. Collect an email only if the respondent opts in to the pilot.
- Ask about ordering behaviour, not personal finances in detail. Use ranges.
- Store responses in an institution-approved form tool. Delete contact details after the pilot.

## A. Survey (target n ≥ 100, ~5 minutes)

1. Which hostel/block do you live in? *(list)*
2. Year of study? *(1/2/3/4/PG)*
3. How often do you order food delivery? *(never / <1 per week / 1–2 / 3–5 / 6+ per week)*
4. In a typical week, how many delivery orders do you place? *(number)*
5. What do you usually spend per order, including fees? *(<₹150 / 150–250 / 250–400 / 400+)*
6. When do you usually order? *(select all: lunch, evening snacks, dinner, after 11 pm)*
7. Which restaurants or cuisines do you order most? *(free text)*
8. How often do you order **together** with friends on one order? *(never / sometimes / often)*
9. If you order together, how do you split the bill? *(one person pays, settle later / UPI split / Splitwise / other)*
10. What annoys you most about group ordering? *(collecting items, money chasing, deciding restaurant, timing, other)*
11. How much do delivery or small-order fees affect whether you order? *(1–5)*
12. Would you join a hostel-mate's group order if it saved you ₹30–60? *(definitely / probably / unsure / no)*
13. What is the longest you'd wait for others to join before ordering? *(10 / 20 / 30 / 45+ min)*
14. Would you be willing to pick up from the hostel gate instead of your room? *(yes / depends / no)*
15. Would you organise group orders for your block if you got a small reward? *(yes / maybe / no)* + optional email for the pilot

**Analysis:** frequency × block × time-slot gives the poolable share (p₂). Q12–Q15 give stated intent. Treat stated intent as an upper bound; the experiment measures actual behaviour.

## B. Interview guide (30 min, 8–10 students: 4 frequent organizers, 4 joiners, 2 non-orderers)

1. **Warm-up:** walk me through the last time you ordered food. Who, when, from where?
2. **Group behaviour:** tell me about the last group order. Who started it? How were items collected? Who paid? Did everyone pay back? How long did it take?
3. **Pain:** what went wrong in the worst group order you remember?
4. **Money:** how do you think about delivery fees? Have you ever not ordered because of them?
5. **Concept test (show prototype):** create or join a pool. Think aloud. What's confusing? Is the per-person breakdown believable and fair?
6. **Trust:** would you join a stranger's pool in your hostel? What would make you trust it?
7. **Organizer motivation (organizers only):** what would make organizing worth it?
8. **Wrap-up:** if this existed tomorrow, when would you first use it?

Capture quotes verbatim with consent. Synthesise into themes (pain, motivation, trust, logistics).

## C. Validation experiment (Wizard-of-Oz, 2 weeks)

**Hypothesis:** if hostel students can see an open group order from their block with a clear per-person saving, ≥ 3 will join within 30 minutes, and ≥ 90% will pay their share.

**Setup**
- Deploy the prototype (Render + Atlas). Recruit 2–3 organizers in 2 blocks.
- Organizers create pools in the app. When a pool closes, the organizer places the real order on their own Swiggy account. The app is the split ledger; members pay the organizer via their usual UPI app and mark it paid. **No payment credentials enter the app.**
- Arm A (week 1): pools without optimizer messages. Arm B (week 2): optimizer + Smart Matching banner.

**Metrics (from the admin dashboard and the organizer log)**
- Pools created, % reaching checkout, members per pool, time-to-fill
- Basket value vs the organizer's typical solo order
- Payment completion within 15 min and 2 h
- Actual savings per member (Swiggy bill vs a solo estimate)
- Qualitative: complaints, pickup issues

**Decision rule:** continue to a full pilot if the formation rate is ≥ 50% and the average is ≥ 3 members per pool in Arm B; otherwise revisit pickup logistics and deadline length (Q13/Q14).

## D. Restaurant conversation (3–5 restaurants near campus)

- How many separate orders do you get from the IIIT hostels at peak? Would one consolidated order of ₹1000+ be easier?
- Would you fund a group milestone (e.g. 10% at ₹1000) if it brought more volume?
- Packing: can items be labelled per student?
