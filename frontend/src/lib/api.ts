export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: { field: string; message: string }[],
  ) {
    super(message);
  }
}

export interface Paged<T> {
  data: T;
  meta?: { page: number; limit: number; total: number; totalPages: number; [k: string]: unknown };
}

/** Thin fetch wrapper. Auth rides on the http-only cookie, so no token is ever handled in JS. */
export async function request<T>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<Paged<T>> {
  const { json, headers, ...rest } = init;
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      credentials: 'include',
      headers: { ...(json !== undefined ? { 'Content-Type': 'application/json' } : {}), ...headers },
      body: json !== undefined ? JSON.stringify(json) : undefined,
      ...rest,
    });
  } catch {
    throw new ApiError(0, 'NETWORK', 'Cannot reach the server. Check your connection.');
  }
  const body = await res.json().catch(() => null);
  if (!res.ok || !body?.success) {
    throw new ApiError(res.status, body?.error?.code ?? 'ERROR', body?.error?.message ?? `Request failed (${res.status})`, body?.error?.details);
  }
  return { data: body.data as T, meta: body.meta };
}

export const api = {
  get: <T>(path: string) => request<T>(path).then((r) => r.data),
  getPaged: <T>(path: string) => request<T>(path),
  post: <T>(path: string, json: unknown = {}) => request<T>(path, { method: 'POST', json }).then((r) => r.data),
  patch: <T>(path: string, json: unknown) => request<T>(path, { method: 'PATCH', json }).then((r) => r.data),
  del: <T>(path: string) => request<T>(path, { method: 'DELETE' }).then((r) => r.data),
};

export const qs = (params: Record<string, string | number | boolean | undefined | null>) => {
  const s = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') s.set(k, String(v));
  });
  const str = s.toString();
  return str ? `?${str}` : '';
};
