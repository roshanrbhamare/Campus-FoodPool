import type { Server } from 'socket.io';

let io: Server | null = null;

export function setIo(server: Server) {
  io = server;
}

export type PoolEvent = 'cart_updated' | 'member_joined' | 'member_left' | 'pool_updated' | 'order_updated';

/** Notify everyone viewing a pool. Clients refetch from the REST API, which stays the source of truth. */
export function emitPoolEvent(poolId: string, event: PoolEvent, payload: Record<string, unknown> = {}) {
  io?.to(`pool:${poolId}`).emit('pool:event', { poolId, event, at: new Date().toISOString(), ...payload });
}

export function emitOrderEvent(orderId: string, poolId: string, payload: Record<string, unknown> = {}) {
  io?.to(`pool:${poolId}`).emit('pool:event', { poolId, orderId, event: 'order_updated', at: new Date().toISOString(), ...payload });
  io?.to(`order:${orderId}`).emit('order:event', { orderId, at: new Date().toISOString(), ...payload });
}
