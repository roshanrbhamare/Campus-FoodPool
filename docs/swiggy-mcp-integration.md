# Swiggy MCP integration

## What was inspected

This development environment had **no Swiggy MCP server connected**, so no tool was called live. The integration is based on Swiggy's public Builders Club documentation (read 17 Dec 2026):

- What is Swiggy MCP: https://mcp.swiggy.com/builders/docs/start/what-is-swiggy-mcp/
- Food tool reference: https://mcp.swiggy.com/builders/docs/reference/food/
- Order-food recipe: https://mcp.swiggy.com/builders/docs/build/recipes/order-food/
- Rate limits: https://mcp.swiggy.com/builders/docs/operate/rate-limits/

Key facts from those pages:

- Separate MCP servers for Food, Instamart, Dineout and Scenes. Each has its own carts, orders and sessions.
- Food endpoint `mcp.swiggy.com/food`, Streamable HTTP transport (JSON-RPC).
- Auth: OAuth 2.1 with PKCE. Session credentials come from the authenticated MCP session, not tool arguments. Access is invite-based (Builders Club; contact builders@swiggy.in).
- Rate limits are not published. The gateway may return 429 with Retry-After (JSON-RPC -32000). Do not poll tracking tools more often than every 10 s.
- **A cart holds one restaurant.** `update_food_cart` with a different `restaurantId` replaces the whole cart.
- `place_food_order` places a real order, is not idempotent, and needs explicit user confirmation. The recipe pays by COD with a ₹1000 cart cap (Builders Club v1 rule). UPI and Swiggy Money flows also exist.

## Food tools listed in the documentation (20)

| Group | Tools |
|---|---|
| Discover | `search_restaurants`, `search_menu`, `get_restaurant_menu`, `get_addresses`, `create_address`, `delete_address` |
| Cart | `update_food_cart`, `get_food_cart`, `flush_food_cart`, `fetch_food_coupons`, `apply_food_coupon` |
| Payment | `get_payment_options`, `check_payment_status`, `confirm_order` |
| Order | `place_food_order` |
| Track | `track_food_order`, `get_food_delivery_status`, `get_food_order_details`, `get_food_orders` |
| Support | `report_error` |

At runtime, `GET /api/integrations/swiggy/status` calls MCP `tools/list` and reports the tools the server actually exposes.

## Mapping tools to Campus FoodPool features

| FoodPool feature | Swiggy MCP tool | Status in prototype |
|---|---|---|
| Restaurant discovery near campus | `search_restaurants {query, latitude, longitude, offset}` → `restaurants[]` (id, name, cuisines, avgRating, deliveryTimeMinutes, costForTwo, veg, imageUrl, availabilityStatus) | **Implemented** in `mcpAdapter.ts` (`SWIGGY_PROVIDER=mcp`). Only `OPEN` restaurants are treated as orderable. |
| Dish search / menu for a pool | `search_menu {query, latitude, longitude, vegFilter?, offset}` → `items[]` (menu_item_id, name, price, isVeg, inStock, restaurant_id, imageUrl) | **Implemented.** Admin import builds a local menu from dishes whose `restaurant_id` matches. |
| Full restaurant menu | `get_restaurant_menu` | Not used: its input schema was not verified against a reference page, so it is not called rather than guessed. |
| Consolidated order to restaurant | `update_food_cart` → `get_food_cart` → `place_food_order` | **Not implemented, by design.** These place a real order on one user's account. Proposed partner flow below. |
| Group offers | `fetch_food_coupons`, `apply_food_coupon` | Not used. Prototype milestones are simulated and labelled as such. |
| Order tracking | `track_food_order`, `get_food_delivery_status` | Not used. Tracking is simulated with organizer-driven status updates. |
| Order history | `get_food_orders` | Not used. History comes from FoodPool's own orders. |

## Architecture

```
controllers ──► catalog.service ──► Mongo demo catalogue (default, always works)
                       │
                       └─► mcpAdapter (read-only) ──► Swiggy Food MCP (Streamable HTTP + Bearer token)
```

- `backend/src/services/swiggy/types.ts`: provider-neutral `CatalogRestaurant` / `CatalogDish`.
- `backend/src/services/swiggy/mcpAdapter.ts`: MCP client (`@modelcontextprotocol/sdk`), lazy connect, tool-result parsing (`structuredContent` or JSON text), rupee→paise normalisation, error mapping (`MCP_NOT_CONFIGURED`, `MCP_UNAVAILABLE`, `MCP_TOOL_ERROR`).
- `backend/src/services/swiggy/catalog.service.ts`: the facade controllers use; `integrationStatus()`, `liveSearchRestaurants()`, `importFromSwiggy()`.
- Restaurant docs keep `source: demo | swiggy_mcp` and `externalId`, so live data can replace demo data without schema changes.

## Configuration

```env
SWIGGY_PROVIDER=mcp
SWIGGY_MCP_URL=https://mcp.swiggy.com/food
SWIGGY_MCP_ACCESS_TOKEN=<OAuth 2.1 access token from Builders Club; server-side only>
SWIGGY_DEFAULT_LAT=13.5550   # search coordinates (IIIT Sri City by default)
SWIGGY_DEFAULT_LNG=80.0240
```

Without these the app uses the seeded demo catalogue and the admin dashboard shows "Mock adapter". The token is never sent to the browser.

## What uses mock data today

Restaurants, menus, ratings, delivery times, group offers, payments, order placement and tracking all use demo data or simulation. Everything is labelled in the UI.

## Proposed production flow (needs a Swiggy partnership)

The core gap: Swiggy MCP models **one user's cart for one restaurant**, while a FoodPool is **many users' carts consolidated into one order**. A pilot would need either:

1. **Organizer-account placement (possible with today's tools):** after FoodPool checkout, the organizer authorises FoodPool to call `update_food_cart` with the consolidated `{menu_item_id, quantity}` list, then `get_food_cart` to confirm Swiggy's live pricing, then `place_food_order` after an explicit confirmation step. Members reimburse the organizer, which the FoodPool ledger already tracks. Constraints: COD ₹1000 cap in v1, one restaurant (matches FoodPool), no retries after a timeout (check `get_food_orders activeOnly=true` first).
2. **Native group-order API (ask to Swiggy):** a group cart with per-member payment links and one delivery, which is what this prototype demonstrates end to end.

Coupons (`fetch_food_coupons` / `apply_food_coupon`) would replace the simulated milestones once real campus group offers exist.
