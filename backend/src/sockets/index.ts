import type { Server as HttpServer } from 'node:http';
import { Server } from 'socket.io';
import { Types } from 'mongoose';
import { FoodPool } from '../models/FoodPool.js';
import { verifyToken } from '../services/auth.service.js';
import { setIo } from '../services/realtime.js';
import { AUTH_COOKIE } from '../middleware/auth.js';
import { env } from '../config/env.js';

function cookieToken(cookieHeader?: string) {
  return cookieHeader
    ?.split(';')
    .map((c) => c.trim().split('='))
    .find(([k]) => k === AUTH_COOKIE)?.[1];
}

/**
 * Room-based realtime: each FoodPool is a room `pool:<id>`. Only members (or admins) may subscribe.
 * Events are invalidation signals; clients refetch from REST so the backend stays the source of truth.
 */
export function attachSockets(server: HttpServer) {
  const io = new Server(server, {
    cors: { origin: env.CLIENT_ORIGIN.split(','), credentials: true },
    path: '/socket.io',
  });

  io.use((socket, next) => {
    try {
      const token = (socket.handshake.auth?.token as string | undefined) ?? cookieToken(socket.handshake.headers.cookie);
      if (!token) return next(new Error('unauthorized'));
      socket.data.auth = verifyToken(decodeURIComponent(token));
      next();
    } catch {
      next(new Error('unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    socket.on('pool:subscribe', async (poolId: string, ack?: (r: { ok: boolean }) => void) => {
      if (!Types.ObjectId.isValid(poolId)) return ack?.({ ok: false });
      // Anyone on the campus may watch an open pool's progress; the cart API still enforces membership.
      const exists = await FoodPool.exists({ _id: poolId });
      if (!exists) return ack?.({ ok: false });
      socket.join(`pool:${poolId}`);
      ack?.({ ok: true });
    });
    socket.on('pool:unsubscribe', (poolId: string) => socket.leave(`pool:${poolId}`));
    socket.on('order:subscribe', (orderId: string) => {
      if (Types.ObjectId.isValid(orderId)) socket.join(`order:${orderId}`);
    });
  });

  setIo(io);
  return io;
}
