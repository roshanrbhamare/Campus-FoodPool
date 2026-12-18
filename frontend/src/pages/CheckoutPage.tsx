import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { AlertTriangle, ArrowLeft, ShieldCheck } from 'lucide-react';
import { poolService } from '@/services';
import { ApiError } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Avatar, Badge, Card, EmptyState, ErrorState, Skeleton, VegMark } from '@/components/ui/primitives';
import { rs } from '@/lib/utils';

/** Organizer reviews the consolidated order before confirming (simulated) checkout. */
export default function CheckoutPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const pool = useQuery({ queryKey: ['pool', id], queryFn: () => poolService.get(id) });
  const cart = useQuery({ queryKey: ['cart', id], queryFn: () => poolService.cart(id) });
  const checkout = useMutation({
    mutationFn: () => poolService.checkout(id, cart.data?.pricing.total),
    onSuccess: (order) => {
      qc.invalidateQueries({ queryKey: ['pool', id] });
      qc.invalidateQueries({ queryKey: ['pools'] });
      toast.success('FoodPool confirmed! Members can now pay their share (simulated).');
      navigate(`/orders/${order.id}`);
    },
    onError: (e: Error) => {
      if (e instanceof ApiError && e.code === 'CART_CHANGED') {
        toast.warning(e.message);
        cart.refetch();
      } else if (e instanceof ApiError && e.code === 'ALREADY_CHECKED_OUT') {
        toast.info('Already checked out');
        pool.refetch().then((r) => r.data?.orderId && navigate(`/orders/${r.data.orderId}`));
      } else toast.error(e.message);
    },
  });

  if (pool.isLoading || cart.isLoading) return <Skeleton className="h-[600px]" />;
  if (pool.isError) return <ErrorState error={pool.error} />;
  if (cart.isError) return <ErrorState error={cart.error} onRetry={() => cart.refetch()} />;
  const p = pool.data!;
  const c = cart.data!;
  if (!p.viewer?.isOrganizer) return <EmptyState title="Only the organizer can check out" body="You'll see your contribution once the organizer confirms the order." action={<Button onClick={() => navigate(`/pools/${id}`)}>Back to FoodPool</Button>} />;
  if (p.orderId) return <EmptyState title="Already checked out" action={<Button onClick={() => navigate(`/orders/${p.orderId}`)}>View order</Button>} />;
  const payers = c.participants.filter((m) => m.total > 0);
  const idle = c.participants.filter((m) => m.total === 0);
  const below = c.pricing.foodValue < p.targetValue;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <button onClick={() => navigate(-1)} className="inline-flex items-center gap-1 text-sm font-semibold text-ink-500 hover:text-ink-900"><ArrowLeft className="h-4 w-4" />Back to FoodPool</button>
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Review consolidated order</h1>
        <p className="text-sm text-ink-500">{p.name} · {p.restaurant.name} · pickup at {p.location}</p>
      </div>
      {below && <Card className="flex gap-3 bg-amber-50 p-4 text-sm text-amber-900 ring-amber-100"><AlertTriangle className="h-5 w-5 shrink-0" />The group is {rs(p.targetValue - c.pricing.foodValue)} below its target. You can still check out, or wait for more items.</Card>}

      <Card className="divide-y divide-ink-100">
        {payers.map((m) => (
          <div key={m.userId} className="p-4">
            <div className="flex items-center gap-3">
              <Avatar name={m.name} color={m.avatarColor} size={32} />
              <p className="flex-1 text-sm font-bold">{m.isMe ? 'You' : m.name}{m.isOrganizer && <Badge tone="brand" className="ml-2">Organizer</Badge>}</p>
              <p className="text-sm font-extrabold">{rs(m.total)}</p>
            </div>
            <ul className="mt-2 space-y-1 pl-11 text-sm text-ink-700">
              {m.items.map((l) => <li key={l.id} className="flex items-center gap-2"><VegMark isVeg={l.isVeg} className="h-3 w-3" /><span className="flex-1">{l.quantity} × {l.name}</span><span className="text-ink-500">{rs(l.subtotal)}</span></li>)}
            </ul>
            <p className="mt-1.5 pl-11 text-[11px] text-ink-400">Food {rs(m.foodValue)}{m.discountShare ? ` − discount ${rs(m.discountShare)}` : ''} + tax {rs(m.taxShare)} + delivery {rs(m.deliveryShare)}</p>
          </div>
        ))}
        {idle.length > 0 && <p className="p-4 text-xs text-ink-500">{idle.map((m) => m.name).join(', ')} added nothing and won't be charged.</p>}
      </Card>

      <Card className="p-5">
        <dl className="space-y-1.5 text-sm">
          <Row k="Food total" v={rs(c.pricing.foodValue)} />
          {c.pricing.discount > 0 && <Row k={`${c.pricing.currentMilestone?.label} (simulated)`} v={`−${rs(c.pricing.discount)}`} green />}
          <Row k="Estimated taxes" v={rs(c.pricing.tax)} />
          <Row k="Delivery fee (one order)" v={rs(c.pricing.deliveryFee)} />
          <div className="my-2 border-t border-dashed border-ink-200" />
          <Row k="Group total" v={rs(c.pricing.total)} bold />
          <Row k="Estimated group savings vs ordering separately" v={rs(c.pricing.savings)} green />
        </dl>
        <div className="mt-4 flex items-start gap-2 rounded-xl bg-ink-50 p-3 text-xs text-ink-500">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-ink-400" />
          Prototype checkout: confirming creates the group order and a pending (simulated) payment for each member. No real order is sent to a restaurant and no money is charged. The cart freezes after confirmation.
        </div>
        <Button size="lg" className="mt-4 w-full" loading={checkout.isPending} onClick={() => checkout.mutate()}>Confirm FoodPool order · {rs(c.pricing.total)}</Button>
      </Card>
    </div>
  );
}

function Row({ k, v, bold, green }: { k: string; v: string; bold?: boolean; green?: boolean }) {
  return <div className={`flex justify-between ${bold ? 'text-base font-extrabold' : ''} ${green ? 'text-emerald-600' : ''}`}><dt>{k}</dt><dd className="font-semibold">{v}</dd></div>;
}
