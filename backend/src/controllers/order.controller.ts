import type { Request, Response } from 'express';
import * as orders from '../services/order.service.js';
import { role, uid } from '../middleware/auth.js';
import { valid } from '../middleware/validate.js';
import { advanceStatusSchema, paginationSchema, simulatePaymentSchema } from '../validators/schemas.js';
import { ok } from '../utils/respond.js';

export async function history(req: Request, res: Response) {
  const { page, limit } = valid(req, 'query', paginationSchema);
  const { items, meta } = await orders.orderHistory(uid(req), page, limit);
  return ok(res, items, 200, meta);
}

export async function get(req: Request, res: Response) {
  return ok(res, await orders.getOrder(String(req.params.id), uid(req), role(req)));
}

export async function simulatePayment(req: Request, res: Response) {
  return ok(res, await orders.simulatePayment(String(req.params.id), uid(req), role(req), valid(req, 'body', simulatePaymentSchema)));
}

export async function advance(req: Request, res: Response) {
  return ok(res, await orders.advanceOrderStatus(String(req.params.id), uid(req), role(req), valid(req, 'body', advanceStatusSchema).status));
}
