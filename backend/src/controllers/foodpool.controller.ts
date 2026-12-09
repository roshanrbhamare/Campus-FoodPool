import type { Request, Response } from 'express';
import * as pools from '../services/foodpool.service.js';
import * as cart from '../services/cart.service.js';
import * as orders from '../services/order.service.js';
import { User } from '../models/User.js';
import { role, uid } from '../middleware/auth.js';
import { valid } from '../middleware/validate.js';
import {
  addItemSchema,
  cancelPoolSchema,
  checkoutSchema,
  createPoolSchema,
  listPoolsSchema,
  updateItemSchema,
  updatePoolSchema,
} from '../validators/schemas.js';
import { ok } from '../utils/respond.js';
import { unauthorized } from '../utils/AppError.js';

const pid = (req: Request) => String(req.params.id);

export async function create(req: Request, res: Response) {
  return ok(res, await pools.createPool(uid(req), valid(req, 'body', createPoolSchema)), 201);
}

export async function list(req: Request, res: Response) {
  const user = await User.findById(uid(req)).select('college').lean();
  if (!user) throw unauthorized();
  const { items, meta } = await pools.listPools(uid(req), user.college, valid(req, 'query', listPoolsSchema));
  return ok(res, items, 200, meta);
}

export async function recommended(req: Request, res: Response) {
  return ok(res, await pools.recommendPools(uid(req), 6));
}

export async function get(req: Request, res: Response) {
  return ok(res, await pools.getPool(pid(req), uid(req)));
}

export async function byInvite(req: Request, res: Response) {
  return ok(res, await pools.getPoolByInvite(String(req.params.code), uid(req)));
}

export async function join(req: Request, res: Response) {
  return ok(res, await pools.joinPool(pid(req), uid(req)));
}

export async function leave(req: Request, res: Response) {
  return ok(res, await pools.leavePool(pid(req), uid(req)));
}

export async function update(req: Request, res: Response) {
  return ok(res, await pools.updatePool(pid(req), uid(req), role(req), valid(req, 'body', updatePoolSchema)));
}

export async function close(req: Request, res: Response) {
  return ok(res, await pools.closePool(pid(req), uid(req), role(req)));
}

export async function cancel(req: Request, res: Response) {
  return ok(res, await pools.cancelPool(pid(req), uid(req), role(req), valid(req, 'body', cancelPoolSchema).reason));
}

export async function getCart(req: Request, res: Response) {
  return ok(res, await cart.getCart(pid(req), uid(req), role(req)));
}

export async function addItem(req: Request, res: Response) {
  return ok(res, await cart.addItem(pid(req), uid(req), valid(req, 'body', addItemSchema)), 201);
}

export async function updateItem(req: Request, res: Response) {
  return ok(res, await cart.updateItem(pid(req), String(req.params.itemId), uid(req), role(req), valid(req, 'body', updateItemSchema)));
}

export async function removeItem(req: Request, res: Response) {
  return ok(res, await cart.removeItem(pid(req), String(req.params.itemId), uid(req), role(req)));
}

export async function checkout(req: Request, res: Response) {
  return ok(res, await orders.checkout(pid(req), uid(req), role(req), valid(req, 'body', checkoutSchema)), 201);
}
