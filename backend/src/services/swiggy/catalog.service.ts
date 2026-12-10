import { Types } from 'mongoose';
import { Restaurant } from '../../models/Restaurant.js';
import { env } from '../../config/env.js';
import { notFound } from '../../utils/AppError.js';
import { isMcpConfigured, listMcpTools, MCP_TOOLS_USED, mcpSearchMenu, mcpSearchRestaurants } from './mcpAdapter.js';
import type { SwiggyIntegrationStatus } from './types.js';

/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * Catalogue facade used by controllers. The demo catalogue (MongoDB, seeded) always works.
 * When SWIGGY_PROVIDER=mcp, live Swiggy search results are available through the integration routes
 * and can be imported into the local catalogue so a FoodPool can be created for them.
 */
export interface RestaurantQuery {
  q?: string;
  cuisine?: string;
  veg?: boolean;
  sort?: 'rating' | 'delivery' | 'cost';
  page: number;
  limit: number;
}

function toCard(r: any) {
  return {
    id: String(r._id),
    name: r.name,
    slug: r.slug,
    description: r.description,
    image: r.image,
    cuisines: r.cuisines,
    rating: r.rating,
    ratingCount: r.ratingCount,
    deliveryEstimateMins: r.deliveryEstimateMins,
    costForTwo: r.costForTwo,
    isPureVeg: r.isPureVeg,
    source: r.source,
    menuCount: r.menu?.length ?? undefined,
    bestsellers: (r.menu ?? []).filter((m: any) => m.isBestseller).slice(0, 3).map((m: any) => m.name),
    isDemoData: r.source === 'demo',
  };
}

export async function listRestaurants(query: RestaurantQuery) {
  const filter: Record<string, unknown> = { isActive: true };
  if (query.cuisine) filter.cuisines = query.cuisine;
  if (query.veg) filter.isPureVeg = true;
  if (query.q) {
    const rx = new RegExp(query.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: rx }, { cuisines: rx }, { 'menu.name': rx }];
  }
  const sort: Record<string, 1 | -1> =
    query.sort === 'delivery' ? { deliveryEstimateMins: 1 } : query.sort === 'cost' ? { costForTwo: 1 } : { rating: -1 };
  const [items, total, cuisines] = await Promise.all([
    Restaurant.find(filter).sort(sort).skip((query.page - 1) * query.limit).limit(query.limit).lean(),
    Restaurant.countDocuments(filter),
    Restaurant.distinct('cuisines', { isActive: true }),
  ]);
  return {
    items: items.map(toCard),
    meta: { page: query.page, limit: query.limit, total, totalPages: Math.ceil(total / query.limit), cuisines: cuisines.sort() },
  };
}

export async function getRestaurant(id: string) {
  const filter = Types.ObjectId.isValid(id) ? { _id: id } : { slug: id };
  const r = await Restaurant.findOne({ ...filter, isActive: true }).lean();
  if (!r) throw notFound('Restaurant not found');
  return { ...toCard(r), menu: groupMenu(r.menu) };
}

export async function getMenu(id: string) {
  const r = await getRestaurant(id);
  return r.menu;
}

function groupMenu(menu: any[]) {
  const groups = new Map<string, any[]>();
  for (const m of menu) {
    const item = {
      id: String(m._id),
      name: m.name,
      description: m.description,
      category: m.category,
      price: m.price,
      isVeg: m.isVeg,
      image: m.image,
      isAvailable: m.isAvailable,
      isBestseller: m.isBestseller,
    };
    groups.set(m.category, [...(groups.get(m.category) ?? []), item]);
  }
  return [...groups.entries()].map(([category, items]) => ({ category, items }));
}

export async function integrationStatus(): Promise<SwiggyIntegrationStatus> {
  if (!isMcpConfigured()) {
    return {
      provider: env.SWIGGY_PROVIDER,
      configured: false,
      connected: false,
      endpoint: env.SWIGGY_MCP_URL,
      discoveredTools: [],
      usedTools: MCP_TOOLS_USED,
      message:
        env.SWIGGY_PROVIDER === 'mcp'
          ? 'SWIGGY_PROVIDER=mcp but SWIGGY_MCP_ACCESS_TOKEN is missing. Using the demo catalogue.'
          : 'Demo catalogue in use. Set SWIGGY_PROVIDER=mcp and an access token to enable live Swiggy search.',
    };
  }
  try {
    const tools = await listMcpTools();
    return {
      provider: 'mcp',
      configured: true,
      connected: true,
      endpoint: env.SWIGGY_MCP_URL,
      discoveredTools: tools,
      usedTools: MCP_TOOLS_USED.filter((t) => tools.includes(t)),
      message: `Connected to Swiggy MCP. ${tools.length} tools discovered.`,
    };
  } catch (err) {
    return {
      provider: 'mcp',
      configured: true,
      connected: false,
      endpoint: env.SWIGGY_MCP_URL,
      discoveredTools: [],
      usedTools: MCP_TOOLS_USED,
      message: err instanceof Error ? err.message : 'Could not reach Swiggy MCP',
    };
  }
}

export const liveSearchRestaurants = (q: string) => mcpSearchRestaurants(q);

/**
 * Imports a live Swiggy restaurant into the local catalogue using dishes returned by search_menu,
 * so it can back a FoodPool. Only dishes whose restaurant_id matches are kept.
 */
export async function importFromSwiggy(externalId: string, name: string, cuisines: string[] = []) {
  const dishes = (await mcpSearchMenu(name)).filter((d) => d.restaurantId === externalId && d.inStock);
  if (dishes.length === 0) throw notFound('Swiggy returned no orderable dishes for this restaurant near campus');
  const slug = `swiggy-${externalId}`;
  const doc = await Restaurant.findOneAndUpdate(
    { slug },
    {
      $set: {
        name,
        slug,
        source: 'swiggy_mcp',
        externalId,
        cuisines,
        isActive: true,
        menu: dishes.map((d) => ({ name: d.name, category: 'From Swiggy', price: d.price, isVeg: d.isVeg, image: d.image, isAvailable: true })),
      },
    },
    { upsert: true, new: true },
  );
  return getRestaurant(String(doc._id));
}
