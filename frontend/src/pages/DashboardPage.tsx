import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Gift, KeyRound, MapPin, Plus, Search, Sparkles, Store, TrendingUp } from 'lucide-react';
import { poolService, metaService, orderService, restaurantService } from '@/services';
import { useAuth } from '@/hooks/useAuth';
import { PoolCard } from '@/components/PoolCard';
import { RestaurantCard } from '@/components/RestaurantCard';
import { Button } from '@/components/ui/button';
import { Badge, Card, EmptyState, ErrorState, Img, Input, SectionTitle, SimBadge, Skeleton } from '@/components/ui/primitives';
import { Dialog } from '@/components/ui/dialog';
import { PoolStatusBadge } from '@/components/PoolBits';
import { dateShort, rs } from '@/lib/utils';

function Row({ children }: { children: React.ReactNode }) {
  return <div className="-mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-2 scrollbar-none md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0">{children}</div>;
}
const Slot = ({ children }: { children: React.ReactNode }) => <div className="w-[78vw] max-w-[320px] shrink-0 snap-start md:w-auto md:max-w-none">{children}</div>;
const CardSkeletons = ({ n = 3 }: { n?: number }) => <Row>{Array.from({ length: n }).map((_, i) => <Slot key={i}><Skeleton className="h-64" /></Slot>)}</Row>;

export default function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [joinOpen, setJoinOpen] = useState(false);
  const [code, setCode] = useState('');
  const recs = useQuery({ queryKey: ['pools', 'recommended'], queryFn: poolService.recommended });
  const mine = useQuery({ queryKey: ['pools', 'mine-active'], queryFn: () => poolService.list({ scope: 'mine', limit: 20 }) });
  const trending = useQuery({ queryKey: ['pools', 'trending'], queryFn: () => poolService.list({ scope: 'open', sort: 'progress', limit: 6 }) });
  const completed = useQuery({ queryKey: ['pools', 'completed-recent'], queryFn: () => poolService.list({ scope: 'completed', limit: 4 }) });
  const restaurants = useQuery({ queryKey: ['restaurants', 'popular'], queryFn: () => restaurantService.list({ sort: 'rating', limit: 6 }) });
  const history = useQuery({ queryKey: ['orders', 'history', 1], queryFn: () => orderService.history(1) });
  const meta = useQuery({ queryKey: ['meta'], queryFn: metaService.get, staleTime: Infinity });

  const active = (mine.data?.data ?? []).filter((p) => ['open', 'locked', 'ordered'].includes(p.status));
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const top = recs.data?.[0];

  const submitCode = (e: FormEvent) => {
    e.preventDefault();
    const c = code.trim().split('/').pop()?.toUpperCase();
    if (c && c.length >= 6) navigate(`/join/${c}`);
  };

  return (
    <div className="space-y-9">
      <section>
        <p className="flex items-center gap-1 text-xs font-semibold text-ink-500"><MapPin className="h-3.5 w-3.5 text-brand-500" />{user?.hostel} · {user?.college}</p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight md:text-[28px]">{greeting}, {user?.name.split(' ')[0]} 👋</h1>
        <p className="text-sm text-ink-500">What is your hostel craving tonight?</p>
        <div className="mt-4 grid grid-cols-3 gap-2.5 md:max-w-xl">
          <button onClick={() => navigate('/pools/new')} className="flex flex-col items-start gap-2 rounded-2xl bg-brand-500 p-3.5 text-left text-white shadow-md shadow-brand-500/30 transition hover:bg-brand-600">
            <Plus className="h-5 w-5" /><span className="text-[13px] font-bold leading-tight">Create FoodPool</span>
          </button>
          <button onClick={() => setJoinOpen(true)} className="flex flex-col items-start gap-2 rounded-2xl bg-white p-3.5 text-left ring-1 ring-ink-200 transition hover:ring-brand-300">
            <KeyRound className="h-5 w-5 text-brand-500" /><span className="text-[13px] font-bold leading-tight">Join with code</span>
          </button>
          <button onClick={() => navigate('/restaurants')} className="flex flex-col items-start gap-2 rounded-2xl bg-white p-3.5 text-left ring-1 ring-ink-200 transition hover:ring-brand-300">
            <Store className="h-5 w-5 text-brand-500" /><span className="text-[13px] font-bold leading-tight">Explore restaurants</span>
          </button>
        </div>
      </section>

      {top && (
        <Link to={`/pools/${top.pool.id}`} className="block">
          <Card className="flex items-center gap-4 overflow-hidden bg-gradient-to-r from-ink-900 to-ink-700 p-4 text-white ring-0 md:p-5">
            <Img src={top.pool.restaurant.image} alt="" className="hidden h-20 w-20 shrink-0 rounded-2xl sm:block" />
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-brand-300"><Sparkles className="h-3.5 w-3.5" />Smart match for you</p>
              <p className="mt-1 text-[15px] font-bold leading-snug md:text-base">{top.headline}</p>
              <p className="mt-1 text-xs text-white/70">{top.reasons.slice(0, 3).join(' · ')}</p>
            </div>
            <ArrowRight className="h-5 w-5 shrink-0 text-brand-300" />
          </Card>
        </Link>
      )}

      <section>
        <SectionTitle title="Your active FoodPools" subtitle="Pools you organise or joined" action={<Link to="/pools?scope=mine" className="text-sm font-bold text-brand-600">See all</Link>} />
        {mine.isLoading ? <CardSkeletons /> : mine.isError ? <ErrorState error={mine.error} onRetry={() => mine.refetch()} /> : active.length === 0 ? (
          <EmptyState title="No active FoodPools yet" body="Join a pool from your block below, or start one and share the invite link." action={<Button onClick={() => navigate('/pools/new')}><Plus className="h-4 w-4" />Create FoodPool</Button>} />
        ) : (
          <Row>{active.map((p) => <Slot key={p.id}><PoolCard pool={p} /></Slot>)}</Row>
        )}
      </section>

      <section>
        <SectionTitle title="Recommended for you" subtitle="Ranked by your hostel, tastes, deadline and progress" action={<Link to="/pools" className="text-sm font-bold text-brand-600">Explore</Link>} />
        {recs.isLoading ? <CardSkeletons /> : recs.isError ? <ErrorState error={recs.error} onRetry={() => recs.refetch()} /> : (recs.data?.length ?? 0) === 0 ? (
          <EmptyState icon={<Search className="h-6 w-6" />} title="No open pools to join right now" body="Be the first. Pools you create show up here for others on your campus." />
        ) : (
          <Row>{recs.data!.slice(0, 6).map((r) => <Slot key={r.pool.id}><PoolCard pool={r.pool} reasons={r.reasons} /></Slot>)}</Row>
        )}
      </section>

      <section>
        <SectionTitle title="Group offers" subtitle="Unlock as your pool grows" action={<SimBadge>Simulated offers</SimBadge>} />
        <div className="grid grid-cols-3 gap-2.5">
          {(meta.data?.milestones ?? []).map((m, i) => (
            <div key={m.threshold} className={`rounded-2xl p-3.5 text-white ${['bg-gradient-to-br from-amber-400 to-brand-500', 'bg-gradient-to-br from-brand-500 to-rose-500', 'bg-gradient-to-br from-rose-500 to-fuchsia-600'][i % 3]}`}>
              <Gift className="h-5 w-5 opacity-90" />
              <p className="mt-2 text-xl font-extrabold leading-none">{m.percentOff}% off</p>
              <p className="mt-1 text-[11px] font-semibold opacity-90">Group order {rs(m.threshold)}+</p>
              <p className="text-[10.5px] opacity-75">up to {rs(m.maxDiscount)} · {m.label}</p>
            </div>
          ))}
        </div>
        <p className="mt-2 text-[11px] text-ink-400">Illustrative demo promotions configured in the prototype. These are not actual Swiggy offers.</p>
      </section>

      <section>
        <SectionTitle title="Trending group orders" subtitle="Closest to their targets on campus" action={<TrendingUp className="h-5 w-5 text-brand-500" />} />
        {trending.isLoading ? <CardSkeletons /> : (trending.data?.data.length ?? 0) === 0 ? <EmptyState title="Nothing trending yet" /> : (
          <Row>{trending.data!.data.slice(0, 3).map((p) => <Slot key={p.id}><PoolCard pool={p} /></Slot>)}</Row>
        )}
      </section>

      <section>
        <SectionTitle title="Popular restaurants" subtitle="Ratings and times are demo data" action={<Link to="/restaurants" className="text-sm font-bold text-brand-600">View all</Link>} />
        {restaurants.isLoading ? <CardSkeletons /> : (
          <Row>{restaurants.data?.data.slice(0, 6).map((r) => <Slot key={r.id}><RestaurantCard r={r} /></Slot>)}</Row>
        )}
      </section>

      <div className="grid gap-6 md:grid-cols-2">
        <section>
          <SectionTitle title="Your recent orders" action={<Link to="/orders" className="text-sm font-bold text-brand-600">History</Link>} />
          <Card className="divide-y divide-ink-100">
            {history.isLoading ? <div className="p-4"><Skeleton className="h-16" /></div> : (history.data?.data.length ?? 0) === 0 ? (
              <p className="p-5 text-sm text-ink-500">No orders yet. Your FoodPool orders will appear here.</p>
            ) : history.data!.data.slice(0, 4).map((o) => (
              <Link key={o.id} to={`/orders/${o.id}`} className="flex items-center gap-3 p-3.5 hover:bg-ink-50">
                <Img src={o.restaurant.image} alt="" className="h-11 w-11 rounded-xl" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold">{o.foodPool.name}</p>
                  <p className="truncate text-xs text-ink-500">{o.restaurant.name} · {dateShort(o.createdAt)}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold">{rs(o.myTotal)}</p>
                  <Badge tone={o.status === 'completed' ? 'neutral' : 'brand'}>{o.statusLabel}</Badge>
                </div>
              </Link>
            ))}
          </Card>
        </section>
        <section>
          <SectionTitle title="Recently completed on campus" />
          <Card className="divide-y divide-ink-100">
            {completed.isLoading ? <div className="p-4"><Skeleton className="h-16" /></div> : (completed.data?.data.length ?? 0) === 0 ? (
              <p className="p-5 text-sm text-ink-500">No completed pools yet.</p>
            ) : completed.data!.data.map((p) => (
              <div key={p.id} className="flex items-center gap-3 p-3.5">
                <Img src={p.restaurant.image} alt="" className="h-11 w-11 rounded-xl" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold">{p.name}</p>
                  <p className="truncate text-xs text-ink-500">{p.restaurant.name} · {p.memberCount} students · {p.location}</p>
                </div>
                <div className="text-right"><p className="text-sm font-bold">{rs(p.currentValue)}</p><PoolStatusBadge status={p.status} /></div>
              </div>
            ))}
          </Card>
        </section>
      </div>

      <Dialog open={joinOpen} onOpenChange={setJoinOpen} title="Join with an invite" description="Paste the invite link or 8-character code your friend shared.">
        <form onSubmit={submitCode} className="space-y-3">
          <Input autoFocus value={code} onChange={(e) => setCode(e.target.value)} placeholder="e.g. 7KQ2M9XP or https://…/join/7KQ2M9XP" />
          <Button type="submit" className="w-full" disabled={code.trim().length < 6}>Find FoodPool</Button>
        </form>
      </Dialog>
    </div>
  );
}
