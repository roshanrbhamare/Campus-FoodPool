import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Clock, Leaf, Plus, Star, Users } from 'lucide-react';
import { poolService, restaurantService } from '@/services';
import { MenuList } from '@/components/MenuList';
import { PoolCard } from '@/components/PoolCard';
import { Button } from '@/components/ui/button';
import { Badge, Card, ErrorState, Img, SectionTitle, Skeleton } from '@/components/ui/primitives';
import { cn, rs } from '@/lib/utils';

export default function RestaurantDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const [vegOnly, setVegOnly] = useState(false);
  const r = useQuery({ queryKey: ['restaurant', id], queryFn: () => restaurantService.get(id) });
  const pools = useQuery({ queryKey: ['pools', 'by-restaurant', id], queryFn: () => poolService.list({ scope: 'open', restaurantId: id, limit: 6 }), enabled: !!r.data });

  if (r.isLoading) return <div className="space-y-4"><Skeleton className="h-52" /><Skeleton className="h-96" /></div>;
  if (r.isError) return <ErrorState error={r.error} onRetry={() => r.refetch()} />;
  const data = r.data!;

  return (
    <div className="space-y-6">
      <button onClick={() => navigate(-1)} className="inline-flex items-center gap-1 text-sm font-semibold text-ink-500 hover:text-ink-900"><ArrowLeft className="h-4 w-4" />Back</button>
      <Card className="overflow-hidden">
        <div className="relative h-44 md:h-56">
          <Img src={data.image} alt={data.name} className="h-full w-full" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 to-transparent" />
          <div className="absolute bottom-4 left-4 right-4 text-white">
            <h1 className="text-2xl font-extrabold md:text-3xl">{data.name}</h1>
            <p className="text-sm text-white/85">{data.cuisines.join(' · ')}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 p-4 text-sm">
          <span className="inline-flex items-center gap-1 font-bold"><Star className="h-4 w-4 fill-veg text-veg" />{data.rating} <span className="font-medium text-ink-400">({data.ratingCount.toLocaleString('en-IN')})</span></span>
          <span className="inline-flex items-center gap-1 font-semibold"><Clock className="h-4 w-4 text-ink-400" />{data.deliveryEstimateMins} min</span>
          <span className="font-semibold">{rs(data.costForTwo)} for two</span>
          {data.isPureVeg && <Badge tone="green"><Leaf className="h-3 w-3" />Pure veg</Badge>}
          {data.isDemoData && <Badge>Demo data</Badge>}
          <p className="w-full text-ink-500">{data.description}</p>
          <Link to={`/pools/new?restaurant=${data.id}`} className="w-full sm:w-auto"><Button className="w-full"><Plus className="h-4 w-4" />Start a FoodPool here</Button></Link>
        </div>
      </Card>

      {(pools.data?.data.length ?? 0) > 0 && (
        <section>
          <SectionTitle title="Open FoodPools from this restaurant" subtitle="Join one instead of ordering alone" action={<Users className="h-5 w-5 text-brand-500" />} />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{pools.data!.data.map((p) => <PoolCard key={p.id} pool={p} />)}</div>
        </section>
      )}

      <section>
        <SectionTitle
          title="Menu"
          subtitle="Join or create a FoodPool to add items to a shared cart"
          action={<button onClick={() => setVegOnly((v) => !v)} className={cn('inline-flex h-8 items-center gap-1 rounded-full border px-3 text-xs font-bold', vegOnly ? 'border-veg bg-emerald-50 text-veg' : 'border-ink-200 bg-white text-ink-700')}><Leaf className="h-3.5 w-3.5" />Veg only</button>}
        />
        <MenuList menu={data.menu} vegOnly={vegOnly} />
      </section>
    </div>
  );
}
