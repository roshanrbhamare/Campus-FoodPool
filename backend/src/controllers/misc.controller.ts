import type { Request, Response } from 'express';
import * as catalog from '../services/swiggy/catalog.service.js';
import * as analytics from '../services/analytics.service.js';
import * as assistant from '../services/assistant.service.js';
import { resetDemo } from '../seed/seed.js';
import { CAMPUSES } from '../seed/data.js';
import { DEFAULT_MILESTONES, PRICING } from '../config/pricing.js';
import { env } from '../config/env.js';
import { uid } from '../middleware/auth.js';
import { valid } from '../middleware/validate.js';
import { assistantSchema, restaurantQuerySchema, swiggyImportSchema, swiggySearchSchema } from '../validators/schemas.js';
import { ok } from '../utils/respond.js';
import { forbidden } from '../utils/AppError.js';

export async function listRestaurants(req: Request, res: Response) {
  const { items, meta } = await catalog.listRestaurants(valid(req, 'query', restaurantQuerySchema));
  return ok(res, items, 200, meta);
}
export async function getRestaurant(req: Request, res: Response) {
  return ok(res, await catalog.getRestaurant(String(req.params.id)));
}
export async function getMenu(req: Request, res: Response) {
  return ok(res, await catalog.getMenu(String(req.params.id)));
}

export async function meta(_req: Request, res: Response) {
  return ok(res, {
    campuses: CAMPUSES,
    milestones: DEFAULT_MILESTONES,
    pricing: PRICING,
    demoMode: env.DEMO_MODE,
    assistantMode: env.GEMINI_API_KEY ? 'llm' : 'rules',
    swiggyProvider: env.SWIGGY_PROVIDER,
    disclaimers: [
      'Prototype: payments, order placement and delivery tracking are simulated.',
      'Ratings, delivery times and group offers are demo data, not actual Swiggy values.',
      'Student verification is simulated; no college records are checked.',
    ],
  });
}

export async function adminDashboard(req: Request, res: Response) {
  const days = Math.min(90, Math.max(7, Number(req.query.days) || 30));
  return ok(res, await analytics.dashboard(days));
}

export async function demoReset(_req: Request, res: Response) {
  if (!env.DEMO_MODE) throw forbidden('Demo mode is disabled');
  return ok(res, await resetDemo());
}

export async function ask(req: Request, res: Response) {
  const { message, poolId } = valid(req, 'body', assistantSchema);
  return ok(res, await assistant.ask(uid(req), message, poolId));
}

export async function swiggyStatus(_req: Request, res: Response) {
  return ok(res, await catalog.integrationStatus());
}
export async function swiggySearch(req: Request, res: Response) {
  return ok(res, await catalog.liveSearchRestaurants(valid(req, 'query', swiggySearchSchema).q));
}
export async function swiggyImport(req: Request, res: Response) {
  const { externalId, name, cuisines } = valid(req, 'body', swiggyImportSchema);
  return ok(res, await catalog.importFromSwiggy(externalId, name, cuisines), 201);
}
