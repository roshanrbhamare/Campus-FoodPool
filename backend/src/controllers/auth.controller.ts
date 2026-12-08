import type { Request, Response, CookieOptions } from 'express';
import * as auth from '../services/auth.service.js';
import { User } from '../models/User.js';
import { env, isProd } from '../config/env.js';
import { AUTH_COOKIE, uid } from '../middleware/auth.js';
import { valid } from '../middleware/validate.js';
import { demoLoginSchema, loginSchema, profileSchema, registerSchema } from '../validators/schemas.js';
import { ok } from '../utils/respond.js';
import { forbidden, notFound } from '../utils/AppError.js';
import { DEMO_PERSONAS } from '../seed/data.js';

const cookieOpts: CookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: isProd,
  maxAge: 7 * 24 * 3600 * 1000,
  path: '/',
};

function sendSession(res: Response, result: { user: unknown; token: string }, status = 200) {
  res.cookie(AUTH_COOKIE, result.token, cookieOpts);
  // The token is also returned so non-browser clients (tests, Postman) can use a Bearer header.
  return ok(res, { user: result.user, token: result.token }, status);
}

export async function register(req: Request, res: Response) {
  return sendSession(res, await auth.register(valid(req, 'body', registerSchema)), 201);
}

export async function login(req: Request, res: Response) {
  const { email, password } = valid(req, 'body', loginSchema);
  return sendSession(res, await auth.login(email, password));
}

export async function demoLogin(req: Request, res: Response) {
  if (!env.DEMO_MODE) throw forbidden('Demo login is disabled');
  const { persona } = valid(req, 'body', demoLoginSchema);
  const user = await User.findOne({ email: DEMO_PERSONAS[persona] });
  if (!user) throw notFound('Demo data not found. Reset the demo first.');
  return sendSession(res, { user: auth.publicUser(user), token: auth.signToken(user) });
}

export async function logout(_req: Request, res: Response) {
  res.clearCookie(AUTH_COOKIE, { ...cookieOpts, maxAge: undefined });
  return ok(res, { loggedOut: true });
}

export async function me(req: Request, res: Response) {
  return ok(res, await auth.me(uid(req)));
}

export async function updateProfile(req: Request, res: Response) {
  return ok(res, await auth.updateProfile(uid(req), valid(req, 'body', profileSchema)));
}

export async function verify(req: Request, res: Response) {
  return ok(res, await auth.simulateVerification(uid(req)));
}
