import { useEffect, useState } from 'react';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { Leaf, Search } from 'lucide-react';
import { restaurantService, type RestaurantFilters } from '@/services';
import { RestaurantCard } from '@/components/RestaurantCard';
import { EmptyState, ErrorState, Input, Select, Skeleton } from '@/components/ui/primitives';
import { cn } from '@/lib/utils';

export default function RestaurantsPage() {
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  const [f, setF] = useState<RestaurantFilters>({ sort: 'rating', limit: 50 });
  useEffect(() => {
    const t = setTimeout(() => setDebounced(q), 250);
    return () => clearTimeout(t);
  }, [q]);
  const list = useQuery({ queryKey: ['restaurants', debounced, f], queryFn: () => restaurantService.list({ ...f, q: debounced }), placeholderData: keepPreviousData });
  const cuisines = (list.data?.meta?.cuisines as string[] | undefined) ?? [];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Restaurants near campus</h1>
        <p className="text-sm text-ink-500">Demo catalogue. Ratings and delivery times are illustrative, not live Swiggy data.</p>
      </div>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search restaurants, cuisines or dishes" className="pl-10" aria-label="Search restaurants" />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button onClick={() => setF((x) => ({ ...x, veg: !x.veg }))} className={cn('inline-flex h-8 items-center gap-1 rounded-full border px-3 text-xs font-bold', f.veg ? 'border-veg bg-emerald-50 text-veg' : 'border-ink-200 bg-white text-ink-700')}>
          <Leaf className="h-3.5 w-3.5" />Pure veg
        </button>
        <div className="flex gap-2 overflow-x-auto scrollbar-none">
          <button onClick={() => setF((x) => ({ ...x, cuisine: undefined }))} className={cn('h-8 shrink-0 rounded-full border px-3 text-xs font-bold', !f.cuisine ? 'border-ink-900 bg-ink-900 text-white' : 'border-ink-200 bg-white text-ink-700')}>All</button>
          {cuisines.map((c) => (
            <button key={c} onClick={() => setF((x) => ({ ...x, cuisine: x.cuisine === c ? undefined : c }))} className={cn('h-8 shrink-0 rounded-full border px-3 text-xs font-bold', f.cuisine === c ? 'border-ink-900 bg-ink-900 text-white' : 'border-ink-200 bg-white text-ink-700')}>{c}</button>
          ))}
        </div>
        <Select value={f.sort} onChange={(e) => setF((x) => ({ ...x, sort: e.target.value as RestaurantFilters['sort'] }))} className="ml-auto h-8 w-auto rounded-full text-xs font-bold" aria-label="Sort">
          <option value="rating">Top rated</option>
          <option value="delivery">Fastest</option>
          <option value="cost">Budget friendly</option>
        </Select>
      </div>
      {list.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-60" />)}</div>
      ) : list.isError ? <ErrorState error={list.error} onRetry={() => list.refetch()} /> : list.data!.data.length === 0 ? (
        <EmptyState icon={<Search className="h-6 w-6" />} title="No restaurants match" body="Try a different search or clear the filters." />
      ) : (
        <div className={cn('grid gap-4 sm:grid-cols-2 lg:grid-cols-3', list.isFetching && 'opacity-70')}>{list.data!.data.map((r) => <RestaurantCard key={r.id} r={r} />)}</div>
      )}
    </div>
  );
}
