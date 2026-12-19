# Demo script (5–6 minute video) and checklist

## Before recording

- [ ] `npm run dev` (or the deployed URL). The backend logs "Seeded demo data".
- [ ] Open http://localhost:5173 in a 1440 px window; optionally a second (incognito) window signed in as rohan@iiits.in (a member of Friday Night Feast).
- [ ] Admin → **Reset demo** if you've clicked around before (restores all seeded pools).
- [ ] Header shows **Live** (sockets connected).
- [ ] Optional: set `GEMINI_API_KEY` to show the LLM assistant; otherwise it runs in rules mode, which still works.

## Script

| Time | Screen | Say |
|---|---|---|
| 0:00 | Landing page | "Hostel students order alone from the same places at the same time. Campus FoodPool turns that into one shared order." |
| 0:20 | Login → **Demo: Student (Aarav)** | "One-click demo personas; real sign-up works too." |
| 0:30 | Dashboard → Smart Match banner | "Smart Matching ranks open pools by Aarav's hostel, block, cuisines and time left. Here: 'Priya and others in Block A are ordering from Slice Republic.'" |
| 0:50 | Open **Friday Night Feast** → Join | "Joining is atomic: capacity, deadline and campus are checked server-side." |
| 1:05 | Menu tab → add 2 items | "I add my own items. Other members' items are visible but I can't edit them." |
| 1:25 | Cart tab → contribution cards | "My contribution, the group total and potential savings are separate. Discount, tax and delivery are split in proportion to food value, never equally, and always add up to the bill." |
| 1:50 | Milestone track + optimizer | "The group was ₹164 short of the 10% milestone; the optimizer suggests items that close the gap. Milestones are clearly labelled simulated." |
| 2:10 | Second (incognito) window: sign in as rohan@iiits.in / Demo@1234 and add an item | "Real time: Aarav's cart updates instantly via Socket.IO, with polling as a fallback." |
| 2:30 | Ask AI → "How much will I pay?" | "The assistant answers from live data. It uses Gemini if a key is set and deterministic rules otherwise." |
| 2:50 | Log out → **Demo: Organizer (Priya)** → same pool | "Priya has organizer controls: edit, close joining, reduce items, cancel." |
| 3:10 | Checkout → confirm | "Checkout is idempotent. A double click or two tabs can't create two orders; it's a unique index plus an atomic claim." |
| 3:30 | Payment page → simulate success | "Each member pays their own share. This is a **simulated** UPI step; no real payment details are collected." |
| 3:50 | Tracking → advance statuses | "Five-step tracking, also simulated. In production this maps to Swiggy MCP `track_food_order`." |
| 4:10 | Log out → **Demo: Admin** → dashboard | "Admin sees pools by status, demand by hostel and day, top restaurants and payment health. Data is seeded and labelled." |
| 4:35 | Swiggy MCP card | "Read-only `search_restaurants` and `search_menu` adapter, from Swiggy's published tool reference; the mock adapter runs when no credentials are set." |
| 4:55 | Slide 5 / closing | "Next: a 4-week pilot at IIIT Sri City to measure whether students really pool." |

## Fallbacks during a live demo

| Problem | Fix |
|---|---|
| Pool deadline passed during rehearsal | Admin → Reset demo (deadlines are relative to seeding time) |
| "Polling" badge instead of "Live" | Still works (10 s refresh); refresh the page |
| A blank image | Images are hot-linked from Unsplash; the card shows a fallback |
| Port in use | `PORT=4001` in `backend/.env` and update the Vite proxy target |
