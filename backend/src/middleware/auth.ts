import type { NextFunction, Request, Response } from 'express';
import { verifyToken, type JwtPayload } from '../services/auth.service.js';
import { forbidden, unauthorized } from '../utils/AppError.js';

export const AUTH_COOKIE = 'fp_token';

declare module 'express-serve-static-core' {
  interface Request {
    auth?: JwtPayload;
  }
}

export function readToken(req: Request): string | undefined {
  const cookie = req.cookies?.[AUTH_COOKIE];
  if (cookie) return cookie;
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) return header.slice(7);
  return undefined;
}

export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const token = readToken(req);
  if (!token) return next(unauthorized());
  try {
    req.auth = verifyToken(token);
    next();
  } catch {
    next(unauthorized('Your session has expired. Please log in again.'));
  }
}

export function requireAdmin(req: Request, _res: Response, next: NextFunction) {
  if (req.auth?.role !== 'admin') return next(forbidden('Admin access only'));
  next();
}

/** Helpers so controllers never touch req.auth directly. */
export const uid = (req: Request) => req.auth!.sub;
export const role = (req: Request) => req.auth!.role;
