import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, PartyPopper } from 'lucide-react';
import { metaService, poolService, restaurantService } from '@/services';
import { useAuth } from '@/hooks/useAuth';
import { PoolForm, defaultPoolValues, toPayload } from '@/components/PoolForm';
import { InviteShare } from '@/components/InviteShare';
import { Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Card, Skeleton } from '@/components/ui/primitives';
import type { Pool } from '@/types';

export default function CreatePoolPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [params] = useSearchParams();
  const [created, setCreated] = useState<Pool | null>(null);
  const meta = useQuery({ queryKey: ['meta'], queryFn: metaService.get, staleTime: Infinity });
  const restaurants = useQuery({ queryKey: ['restaurants', 'all'], queryFn: () => restaurantService.list({ limit: 50 }) });
  const create = useMutation({
    mutationFn: poolService.create,
    onSuccess: (pool) => {
      qc.invalidateQueries({ queryKey: ['pools'] });
      setCreated(pool);
    },
  });

  const locations = meta.data?.campuses.find((c) => c.name === user?.college)?.locations ?? [user?.hostel ?? ''];
  const ready = meta.data && restaurants.data && user;

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <button onClick={() => navigate(-1)} className="inline-flex items-center gap-1 text-sm font-semibold text-ink-500 hover:text-ink-900"><ArrowLeft className="h-4 w-4" />Back</button>
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Create a FoodPool</h1>
        <p className="text-sm text-ink-500">You'll be the organizer. Share the link and everyone adds their own items.</p>
      </div>
      <Card className="p-5">
        {!ready ? <div className="space-y-4">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-11" />)}</div> : (
          <PoolForm
            initial={defaultPoolValues(user.hostel, params.get('restaurant') ?? '')}
            restaurants={restaurants.data.data}
            locations={locations.includes(user.hostel) ? locations : [user.hostel, ...locations]}
            submitLabel="Create FoodPool"
            loading={create.isPending}
            serverError={create.error?.message}
            onSubmit={(v) => create.mutate(toPayload(v))}
          />
        )}
      </Card>
      <Dialog open={!!created} onOpenChange={(o) => { if (!o && created) navigate(`/pools/${created.id}`); }} title="Your FoodPool is live!" description="Share the invite with your hostel group. You can start adding your own items now.">
        {created && (
          <div className="space-y-4">
            <div className="flex items-center gap-3 rounded-2xl bg-brand-50 p-3"><PartyPopper className="h-6 w-6 text-brand-500" /><p className="text-sm font-bold text-brand-700">{created.name} · {created.restaurant.name}</p></div>
            <InviteShare code={created.inviteCode} poolName={created.name} />
            <Button className="w-full" size="lg" onClick={() => navigate(`/pools/${created.id}`)}>Go to FoodPool & add items</Button>
          </div>
        )}
      </Dialog>
    </div>
  );
}
