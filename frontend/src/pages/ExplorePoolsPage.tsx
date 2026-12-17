import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Search, SlidersHorizontal } from 'lucide-react';
import { metaService, poolService, restaurantService, type PoolFilters } from '@/services';
import { useAuth } from '@/hooks/useAuth';
import { PoolCard } from '@/components/PoolCard';
import { Button } from '@/components/ui/button';
import { EmptyState, ErrorState, Input, Select, Skeleton } from '@/components/ui/primitives';
import { cn } from '@/lib/utils';

const SCOPES: { v: NonNullable<PoolFilters['scope']>; label: string }[] = [
  { v: 'open', label: 'Open to join' },
  { v: 'mine', label: 'My pools' },
  { v: 'active', label: 'All active' },
  { v: 'completed', label: 'Completed' },
];

export default function ExplorePoolsPage() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const scope = (params.get('scope') as PoolFilters['scope']) ?? 'open';
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  const [filters, setFilters] = useState<PoolFilters>({ sort: 'deadline' });
  const [page, setPage] = useState(1);
  const [showFilters, setShowFilters] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => { setDebounced(q); setPage(1); }, 250);
    return () => clearTimeout(t);
  }, [q]);

  const meta = useQuery({ queryKey: ['meta'], queryFn: metaService.get, staleTime: Infinity });
  const restaurants = useQuery({ queryKey: ['restaurants', 'all'], queryFn: () => restaurantService.list({ limit: 50 }) });
  const list = useQuery({
    queryKey: ['pools', 'explore', scope, debounced, filters, page],
    queryFn: () => poolService.list({ ...filters, scope, q: debounced, page, limit: 9 }),
    placeholderData: keepPreviousData,
    refetchInterval: 20_000,
  });
  const locations = meta.data?.campuses.find((c) => c.name === user?.college)?.locations ?? [];
  const set = (patch: PoolFilters) => { setFilters((f) => ({ ...f, ...patch })); setPage(1); };
  const activeFilterCount = [filters.restaurantId, filters.location, filters.maxMinutesLeft, filters.minProgress].filter(Boolean).length;
  const totalPages = list.data?.meta?.totalPages ?? 1;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">FoodPools on {user?.college}</h1>
        <p className="text-sm text-ink-500">Join a group order from your block and split fees fairly.</p>
      </div>
      <div className="flex gap-2 overflow-x-auto scrollbar-none">
        {SCOPES.map((s) => (
          <button key={s.v} onClick={() => { setParams(s.v === 'open' ? {} : { scope: s.v }); setPage(1); }} className={cn('h-9 shrink-0 rounded-full px-4 text-sm font-bold', scope === s.v ? 'bg-ink-900 text-white' : 'bg-white text-ink-700 ring-1 ring-ink-200')}>{s.label}</button>
        ))}
      </div>
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by pool or restaurant" className="pl-10" aria-label="Search pools" />
        </div>
        <Button variant="outline" className="h-11" onClick={() => setShowFilters((v) => !v)}><SlidersHorizontal className="h-4 w-4" />Filters{activeFilterCount ? ` (${activeFilterCount})` : ''}</Button>
      </div>
      {showFilters && (
        <div className="grid gap-3 rounded-2xl bg-white p-4 ring-1 ring-ink-200 sm:grid-cols-2 lg:grid-cols-5">
          <Select value={filters.restaurantId ?? ''} onChange={(e) => set({ restaurantId: e.target.value || undefined })} aria-label="Restaurant">
            <option value="">Any restaurant</option>
            {restaurants.data?.data.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </Select>
          <Select value={filters.location ?? ''} onChange={(e) => set({ location: e.target.value || undefined })} aria-label="Hostel or block">
            <option value="">Any hostel / block</option>
            {locations.map((l) => <option key={l}>{l}</option>)}
          </Select>
          <Select value={filters.maxMinutesLeft ?? ''} onChange={(e) => set({ maxMinutesLeft: Number(e.target.value) || undefined })} aria-label="Time remaining">
            <option value="">Any time left</option>
            <option value="30">Closing in 30 min</option>
            <option value="60">Closing in 1 hour</option>
            <option value="180">Closing in 3 hours</option>
          </Select>
          <Select value={filters.minProgress ?? ''} onChange={(e) => set({ minProgress: Number(e.target.value) || undefined })} aria-label="Order progress">
            <option value="">Any progress</option>
            <option value="25">25%+ to target</option>
            <option value="50">50%+ to target</option>
            <option value="75">75%+ to target</option>
          </Select>
          <Select value={filters.sort} onChange={(e) => set({ sort: e.target.value as PoolFilters['sort'] })} aria-label="Sort">
            <option value="deadline">Closing soonest</option>
            <option value="progress">Most progress</option>
            <option value="newest">Newest</option>
          </Select>
          {activeFilterCount > 0 && <button className="text-left text-sm font-bold text-brand-600 lg:col-span-5" onClick={() => set({ restaurantId: undefined, location: undefined, maxMinutesLeft: undefined, minProgress: undefined })}>Clear filters</button>}
        </div>
      )}
      {list.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-72" />)}</div>
      ) : list.isError ? <ErrorState error={list.error} onRetry={() => list.refetch()} /> : list.data!.data.length === 0 ? (
        <EmptyState icon={<Search className="h-6 w-6" />} title="No FoodPools found" body={scope === 'open' ? 'No open pools match. Start one and invite your block.' : 'Nothing here yet.'} />
      ) : (
        <>
          <div className={cn('grid gap-4 sm:grid-cols-2 lg:grid-cols-3', list.isFetching && 'opacity-80')}>{list.data!.data.map((p) => <PoolCard key={p.id} pool={p} />)}</div>
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-3">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}><ChevronLeft className="h-4 w-4" />Prev</Button>
              <span className="text-sm font-semibold text-ink-500">Page {page} of {totalPages}</span>
              <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>Next<ChevronRight className="h-4 w-4" /></Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
