import { useQuery, useQueryClient } from '@tanstack/react-query';
import { authService } from '@/services';
import { ApiError } from '@/lib/api';
import type { User } from '@/types';

export function useAuth() {
  const q = useQuery<User | null>({
    queryKey: ['me'],
    queryFn: async () => {
      try {
        return await authService.me();
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) return null;
        throw e;
      }
    },
    staleTime: 5 * 60_000,
  });
  return { user: q.data ?? null, isLoading: q.isLoading, error: q.error };
}

export function useSetSession() {
  const qc = useQueryClient();
  return (user: User | null) => {
    qc.clear();
    qc.setQueryData(['me'], user);
  };
}
