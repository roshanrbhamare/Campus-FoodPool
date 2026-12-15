import { useEffect } from 'react';
import { io, type Socket } from 'socket.io-client';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useUi } from '@/store/ui';

let socket: Socket | null = null;

function getSocket() {
  if (!socket) {
    socket = io({ path: '/socket.io', withCredentials: true, transports: ['websocket', 'polling'] });
    socket.on('connect', () => useUi.getState().setSocketConnected(true));
    socket.on('disconnect', () => useUi.getState().setSocketConnected(false));
    socket.on('connect_error', () => useUi.getState().setSocketConnected(false));
  }
  return socket;
}

export function disconnectSocket() {
  socket?.disconnect();
  socket = null;
}

interface PoolEvent {
  poolId: string;
  orderId?: string;
  event: 'cart_updated' | 'member_joined' | 'member_left' | 'pool_updated' | 'order_updated';
  name?: string;
  userId?: string;
}

/**
 * Subscribes to a FoodPool room. Socket events only invalidate cached queries; data is always
 * refetched from the REST API. When the socket is down, pages fall back to polling (see refetchInterval).
 */
export function usePoolRealtime(poolId: string | undefined, myUserId?: string) {
  const qc = useQueryClient();
  useEffect(() => {
    if (!poolId) return;
    const s = getSocket();
    const subscribe = () => s.emit('pool:subscribe', poolId);
    subscribe();
    s.on('connect', subscribe);
    const onEvent = (e: PoolEvent) => {
      if (e.poolId !== poolId) return;
      qc.invalidateQueries({ queryKey: ['pool', poolId] });
      qc.invalidateQueries({ queryKey: ['cart', poolId] });
      if (e.orderId) qc.invalidateQueries({ queryKey: ['order', e.orderId] });
      if (e.event === 'member_joined' && e.userId !== myUserId && e.name) toast(`${e.name} joined the FoodPool 🎉`);
    };
    s.on('pool:event', onEvent);
    return () => {
      s.emit('pool:unsubscribe', poolId);
      s.off('pool:event', onEvent);
      s.off('connect', subscribe);
    };
  }, [poolId, myUserId, qc]);
}

export function useOrderRealtime(orderId: string | undefined, poolId?: string) {
  const qc = useQueryClient();
  useEffect(() => {
    if (!orderId) return;
    const s = getSocket();
    const subscribe = () => {
      s.emit('order:subscribe', orderId);
      if (poolId) s.emit('pool:subscribe', poolId);
    };
    subscribe();
    s.on('connect', subscribe);
    const onEvent = () => qc.invalidateQueries({ queryKey: ['order', orderId] });
    s.on('order:event', onEvent);
    return () => {
      s.off('order:event', onEvent);
      s.off('connect', subscribe);
    };
  }, [orderId, poolId, qc]);
}

/** Poll every 10s only when realtime is unavailable. */
export function useFallbackInterval() {
  const connected = useUi((s) => s.socketConnected);
  return connected ? false : 10_000;
}

/** Opens the shared socket once the user is signed in so the header can show live status. */
export function useSocketConnection(enabled: boolean) {
  useEffect(() => {
    if (enabled) getSocket();
  }, [enabled]);
}
