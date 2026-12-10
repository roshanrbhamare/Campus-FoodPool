import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { env } from '../../config/env.js';
import { AppError } from '../../utils/AppError.js';
import type { CatalogDish, CatalogRestaurant } from './types.js';

/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * Read-only adapter for the Swiggy Food MCP server (Swiggy Builders Club).
 *
 * Tools used (names and argument shapes taken from https://mcp.swiggy.com/builders/docs/reference/food/):
 *   - search_restaurants { query, latitude, longitude, offset }
 *   - search_menu        { query, latitude, longitude, vegFilter?, offset }
 *
 * Deliberately NOT used by the prototype: update_food_cart, place_food_order, confirm_order and
 * other mutating tools. They place real orders on a single user's Swiggy account (one restaurant
 * per cart, COD capped by Builders Club rules), which needs explicit user consent and a partnership.
 *
 * Auth: OAuth 2.1 + PKCE handled outside this app; supply the resulting access token via
 * SWIGGY_MCP_ACCESS_TOKEN. Tokens are server-side only and never sent to the browser.
 */
let client: Client | null = null;
let connecting: Promise<Client> | null = null;

export const MCP_TOOLS_USED = ['search_restaurants', 'search_menu'];

export function isMcpConfigured() {
  return env.SWIGGY_PROVIDER === 'mcp' && Boolean(env.SWIGGY_MCP_ACCESS_TOKEN);
}

async function getClient(): Promise<Client> {
  if (client) return client;
  if (!isMcpConfigured()) throw new AppError(503, 'MCP_NOT_CONFIGURED', 'Swiggy MCP is not configured. Using demo catalogue.');
  connecting ??= (async () => {
    const c = new Client({ name: 'campus-foodpool', version: '1.0.0' });
    const transport = new StreamableHTTPClientTransport(new URL(env.SWIGGY_MCP_URL), {
      requestInit: { headers: { Authorization: `Bearer ${env.SWIGGY_MCP_ACCESS_TOKEN}` } },
    });
    await c.connect(transport);
    client = c;
    return c;
  })().catch((err) => {
    connecting = null;
    throw new AppError(502, 'MCP_UNAVAILABLE', `Could not connect to Swiggy MCP: ${err instanceof Error ? err.message : String(err)}`);
  });
  return connecting;
}

function parseToolResult(result: any): any {
  if (result?.isError) {
    const text = result.content?.find((c: any) => c.type === 'text')?.text ?? 'Swiggy MCP tool error';
    throw new AppError(502, 'MCP_TOOL_ERROR', text);
  }
  if (result?.structuredContent) return result.structuredContent;
  const text = result?.content?.find((c: any) => c.type === 'text')?.text;
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    return { raw: text };
  }
}

async function callTool(name: string, args: Record<string, unknown>) {
  const c = await getClient();
  const res = await c.callTool({ name, arguments: args });
  const parsed = parseToolResult(res);
  return parsed?.data ?? parsed;
}

export async function listMcpTools(): Promise<string[]> {
  const c = await getClient();
  const res = await c.listTools();
  return res.tools.map((t) => t.name);
}

const toPaise = (rupees: unknown) => (typeof rupees === 'number' ? Math.round(rupees * 100) : null);

export async function mcpSearchRestaurants(query: string, offset = 0): Promise<{ items: CatalogRestaurant[]; hasMore: boolean }> {
  const data = await callTool('search_restaurants', {
    query,
    latitude: env.SWIGGY_DEFAULT_LAT,
    longitude: env.SWIGGY_DEFAULT_LNG,
    offset,
  });
  const restaurants: any[] = data?.restaurants ?? [];
  return {
    hasMore: Boolean(data?.hasMore),
    items: restaurants.map((r) => ({
      id: String(r.id ?? r.name),
      name: r.name,
      cuisines: r.cuisines ?? [],
      rating: r.avgRating ?? null,
      ratingCount: r.totalRatings ?? null,
      deliveryEstimateMins: r.deliveryTimeMinutes ?? null,
      // costForTwo is shown by Swiggy as a rupee figure; normalise to paise.
      costForTwo: toPaise(r.costForTwo),
      image: r.imageUrl ?? '',
      isPureVeg: Boolean(r.veg),
      areaName: r.areaName,
      offer: r.offer,
      isOpen: (r.availabilityStatus ?? 'OPEN') === 'OPEN',
      source: 'swiggy_mcp' as const,
    })),
  };
}

export async function mcpSearchMenu(query: string, opts: { vegOnly?: boolean; offset?: number } = {}): Promise<CatalogDish[]> {
  const data = await callTool('search_menu', {
    query,
    latitude: env.SWIGGY_DEFAULT_LAT,
    longitude: env.SWIGGY_DEFAULT_LNG,
    ...(opts.vegOnly ? { vegFilter: 1 } : {}),
    offset: opts.offset ?? 0,
  });
  const items: any[] = data?.items ?? [];
  return items.map((i) => ({
    id: String(i.menu_item_id),
    name: i.name,
    price: toPaise(i.price) ?? 0,
    isVeg: Boolean(i.isVeg),
    image: i.imageUrl ?? '',
    restaurantId: String(i.restaurant_id),
    restaurantName: i.restaurant_name,
    inStock: i.inStock !== false,
    source: 'swiggy_mcp' as const,
  }));
}
