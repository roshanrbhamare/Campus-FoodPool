import { api, qs } from '@/lib/api';
import type { AppMeta, Cart, Order, OrderSummary, Pool, Recommendation, RestaurantCard, RestaurantDetail, User } from '@/types';

export const authService = {
  me: () => api.get<User>('/auth/me'),
  login: (email: string, password: string) => api.post<{ user: User }>('/auth/login', { email, password }),
  demoLogin: (persona: 'student' | 'organizer' | 'admin' | 'friend') => api.post<{ user: User }>('/auth/demo-login', { persona }),
  register: (body: Record<string, string>) => api.post<{ user: User }>('/auth/register', body),
  logout: () => api.post('/auth/logout'),
  updateProfile: (body: unknown) => api.patch<User>('/auth/me', body),
  verify: () => api.post<User>('/auth/me/verify'),
};

export const metaService = { get: () => api.get<AppMeta>('/meta') };

export interface RestaurantFilters {
  q?: string;
  cuisine?: string;
  veg?: boolean;
  sort?: 'rating' | 'delivery' | 'cost';
  page?: number;
  limit?: number;
}

export const restaurantService = {
  list: (f: RestaurantFilters = {}) =>
    api.getPaged<RestaurantCard[]>(`/restaurants${qs({ ...f, veg: f.veg ? 'true' : undefined })}`),
  get: (id: string) => api.get<RestaurantDetail>(`/restaurants/${id}`),
};

export interface PoolFilters {
  scope?: 'open' | 'active' | 'mine' | 'completed' | 'all';
  restaurantId?: string;
  location?: string;
  maxMinutesLeft?: number;
  minProgress?: number;
  q?: string;
  sort?: 'deadline' | 'progress' | 'newest';
  page?: number;
  limit?: number;
}

export const poolService = {
  list: (f: PoolFilters = {}) => api.getPaged<Pool[]>(`/foodpools${qs({ ...f })}`),
  recommended: () => api.get<Recommendation[]>('/foodpools/recommended'),
  get: (id: string) => api.get<Pool>(`/foodpools/${id}`),
  byInvite: (code: string) => api.get<Pool>(`/foodpools/invite/${code}`),
  create: (body: unknown) => api.post<Pool>('/foodpools', body),
  update: (id: string, body: unknown) => api.patch<Pool>(`/foodpools/${id}`, body),
  join: (id: string) => api.post<Pool>(`/foodpools/${id}/join`),
  leave: (id: string) => api.post(`/foodpools/${id}/leave`),
  close: (id: string) => api.post<Pool>(`/foodpools/${id}/close`),
  cancel: (id: string, reason?: string) => api.post<Pool>(`/foodpools/${id}/cancel`, { reason }),
  cart: (id: string) => api.get<Cart>(`/foodpools/${id}/cart`),
  addItem: (id: string, menuItemId: string, quantity = 1) => api.post<Cart>(`/foodpools/${id}/items`, { menuItemId, quantity }),
  updateItem: (id: string, itemId: string, quantity: number) => api.patch<Cart>(`/foodpools/${id}/items/${itemId}`, { quantity }),
  removeItem: (id: string, itemId: string) => api.del<Cart>(`/foodpools/${id}/items/${itemId}`),
  checkout: (id: string, expectedTotal?: number) => api.post<Order>(`/foodpools/${id}/checkout`, { expectedTotal }),
};

export const orderService = {
  get: (id: string) => api.get<Order>(`/orders/${id}`),
  history: (page = 1) => api.getPaged<OrderSummary[]>(`/orders/history${qs({ page, limit: 20 })}`),
  pay: (id: string, outcome: 'success' | 'failure', forUserId?: string) =>
    api.post<{ payment: unknown; order: Order }>(`/orders/${id}/payment/simulate`, { outcome, forUserId }),
  advance: (id: string) => api.post<Order>(`/orders/${id}/status`, {}),
};

export const assistantService = {
  ask: (message: string, poolId?: string) =>
    api.post<{ answer: string; mode: 'llm' | 'rules'; intent: string; actions: { label: string; href: string }[] }>('/assistant/chat', { message, poolId }),
};

export interface AdminDashboard {
  dataNotice: string;
  kpis: Record<string, number>;
  poolsByStatus: { status: string; count: number }[];
  topRestaurants: { id: string; name: string; orders: number; gov: number; participants: number }[];
  activity: { date: string; created: number; completed: number; value: number }[];
  hostels: { location: string; pools: number; value: number }[];
  payments: { status: string; count: number; amount: number }[];
  recentPools: { id: string; name: string; restaurant: string; organizer: string; location: string; status: string; members: number; value: number; createdAt: string }[];
}

export const adminService = {
  dashboard: (days = 30) => api.get<AdminDashboard>(`/admin/dashboard${qs({ days })}`),
  reset: () => api.post<{ reset: boolean }>('/admin/demo/reset'),
  swiggyStatus: () =>
    api.get<{ provider: string; configured: boolean; connected: boolean; endpoint: string; discoveredTools: string[]; usedTools: string[]; message: string }>('/integrations/swiggy/status'),
};
