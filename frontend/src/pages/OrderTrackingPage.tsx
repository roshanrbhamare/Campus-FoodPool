import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ArrowLeft, Check, ChefHat, CircleDollarSign, MapPin, PackageCheck, ShoppingBag, Truck, Users } from 'lucide-react';
import { orderService } from '@/services';
import { useFallbackInterval, useOrderRealtime } from '@/hooks/useRealtime';
import { Button } from '@/components/ui/button';
import { Avatar, Badge, Card, ErrorState, Img, SimBadge, Skeleton, VegMark } from '@/components/ui/primitives';
import { clock, cn, dateTime, rs } from '@/lib/utils';
import type { OrderStatus } from '@/types';

const ICONS: Record<string, typeof Check> = { awaiting_payment: Users, placed: ShoppingBag, preparing: ChefHat, ready: Truck, completed: PackageCheck };
const NEXT_LABEL: Partial<Record<OrderStatus, string>> = { placed: 'Mark restaurant preparing', preparing: 'Mark ready for pickup', ready: 'Mark completed' };

export default function OrderTrackingPage() {
  const { id = '' } = useParams();
  const qc = useQueryClient();
  const poll = useFallbackInterval();
  const order = useQuery({ queryKey: ['order', id], queryFn: () => orderService.get(id), refetchInterval: poll });
  useOrderRealtime(id, order.data?.foodPool._id);
  const advance = useMutation({
    mutationFn: () => orderService.advance(id),
    onSuccess: (o) => { qc.setQueryData(['order', id], o); qc.invalidateQueries({ queryKey: ['orders'] }); toast.success(o.statusLabel); },
    onError: (e: Error) => toast.error(e.message),
  });
  const settle = useMutation({
    mutationFn: (userId: string) => orderService.pay(id, 'success', userId),
    onSuccess: (r) => { qc.setQueryData(['order', id], r.order); toast.success('Marked as collected (simulated cash)'); },
    onError: (e: Error) => toast.error(e.message),
  });

  if (order.isLoading) return <div className="space-y-4"><Skeleton className="h-40" /><Skeleton className="h-80" /></div>;
  if (order.isError) return <ErrorState error={order.error} onRetry={() => order.refetch()} />;
  const o = order.data!;
  const mine = o.viewer.myContribution;
  const paidCount = o.contributions.filter((c) => c.paymentStatus === 'success').length;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Link to={`/pools/${o.foodPool._id}`} className="inline-flex items-center gap-1 text-sm font-semibold text-ink-500 hover:text-ink-900"><ArrowLeft className="h-4 w-4" />FoodPool</Link>
      <Card className="flex items-center gap-4 p-4">
        <Img src={o.restaurant.image} alt="" className="h-16 w-16 rounded-2xl" />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold uppercase tracking-wider text-ink-400">Group order</p>
          <h1 className="truncate text-xl font-extrabold">{o.foodPool.name}</h1>
          <p className="truncate text-sm text-ink-500">{o.restaurant.name} · organised by {o.organizer.name}</p>
        </div>
        <SimBadge>Simulated tracking</SimBadge>
      </Card>

      {mine && (
        <Card className={cn('flex flex-wrap items-center gap-3 p-4', mine.paymentStatus === 'success' ? 'bg-emerald-50 ring-emerald-100' : 'bg-brand-50 ring-brand-100')}>
          <CircleDollarSign className={cn('h-6 w-6', mine.paymentStatus === 'success' ? 'text-emerald-600' : 'text-brand-600')} />
          <div className="flex-1">
            <p className="font-extrabold">Your contribution: {rs(mine.total)}</p>
            <p className="text-xs text-ink-500">{mine.paymentStatus === 'success' ? 'Paid (simulated)' : mine.paymentStatus === 'failed' ? 'Last attempt failed' : 'Payment pending'}{mine.savings > 0 ? ` · you save ~${rs(mine.savings)}` : ''}</p>
          </div>
          {mine.paymentStatus !== 'success' && o.status === 'awaiting_payment' ? <Link to={`/orders/${o.id}/pay`}><Button>Pay my share</Button></Link> : <Link to={`/orders/${o.id}/pay`}><Button variant="outline" size="sm">Payment summary</Button></Link>}
        </Card>
      )}

      <Card className="p-5">
        <div className="mb-4 flex items-center justify-between">
          <p className="font-extrabold">Order status</p>
          {o.pickupPoint && <span className="inline-flex items-center gap-1 text-xs font-semibold text-ink-500"><MapPin className="h-3.5 w-3.5" />{o.pickupPoint} · {clock(o.foodPool.pickupTime)}</span>}
        </div>
        <ol className="relative space-y-5">
          {o.timeline.map((t, i) => {
            const Icon = ICONS[t.status] ?? Check;
            return (
              <li key={t.status} className="relative flex gap-3">
                {i < o.timeline.length - 1 && <span className={cn('absolute left-[17px] top-9 h-[calc(100%-12px)] w-0.5', t.done && o.timeline[i + 1].done ? 'bg-brand-500' : 'bg-ink-200')} />}
                <span className={cn('relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full', t.done ? 'bg-brand-500 text-white' : 'bg-ink-100 text-ink-400', t.current && 'pulse-ring')}>
                  {t.done && !t.current ? <Check className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
                </span>
                <div className="pt-1.5">
                  <p className={cn('text-sm font-bold', !t.done && 'text-ink-400')}>{t.status === 'ready' ? 'Ready for pickup' : t.label}</p>
                  <p className="text-xs text-ink-500">
                    {t.at ? dateTime(t.at) : t.status === 'placed' && o.status === 'awaiting_payment' ? `Waiting for payments: ${paidCount}/${o.contributions.length} paid` : 'Pending'}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
        {o.viewer.canAdvance && NEXT_LABEL[o.status] && (
          <div className="mt-5 rounded-xl bg-ink-50 p-3">
            <p className="mb-2 text-xs text-ink-500">Demo control: the prototype has no live restaurant or delivery feed, so the organizer advances the status manually.</p>
            <Button variant="dark" className="w-full" loading={advance.isPending} onClick={() => advance.mutate()}>{NEXT_LABEL[o.status]}</Button>
          </div>
        )}
      </Card>

      <Card className="divide-y divide-ink-100">
        <div className="flex items-center justify-between p-4"><p className="font-extrabold">Contributions</p><Badge tone={o.paymentStatus === 'paid' ? 'green' : 'amber'}>{paidCount}/{o.contributions.length} paid</Badge></div>
        {o.contributions.map((c) => (
          <div key={c.user} className="flex items-center gap-3 p-4">
            <Avatar name={c.name} size={32} color={c.isMe ? '#FC8019' : undefined} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold">{c.isMe ? 'You' : c.name}</p>
              <p className="truncate text-xs text-ink-500">{o.items.filter((i) => i.user === c.user).map((i) => `${i.quantity}× ${i.name}`).join(', ')}</p>
            </div>
            <div className="text-right">
              <p className="text-sm font-extrabold">{rs(c.total)}</p>
              <Badge tone={c.paymentStatus === 'success' ? 'green' : c.paymentStatus === 'failed' ? 'red' : 'neutral'}>{c.paymentStatus === 'success' ? 'Paid' : c.paymentStatus === 'failed' ? 'Failed' : 'Pending'}</Badge>
            </div>
            {o.viewer.isOrganizer && !c.isMe && c.paymentStatus !== 'success' && o.status === 'awaiting_payment' && (
              <Button size="sm" variant="outline" loading={settle.isPending && settle.variables === c.user} onClick={() => settle.mutate(c.user)}>Mark collected</Button>
            )}
          </div>
        ))}
      </Card>

      <Card className="p-5">
        <p className="mb-3 font-extrabold">Bill (group)</p>
        <ul className="mb-3 space-y-1 text-sm">
          {o.items.map((i, k) => <li key={k} className="flex items-center gap-2"><VegMark isVeg={i.isVeg} className="h-3 w-3" /><span className="flex-1">{i.quantity} × {i.name} <span className="text-xs text-ink-400">({i.userName})</span></span><span>{rs(i.subtotal)}</span></li>)}
        </ul>
        <dl className="space-y-1 border-t border-dashed border-ink-200 pt-3 text-sm">
          <Row k="Food" v={rs(o.pricing.foodValue)} />
          {o.pricing.discount > 0 && <Row k={`${o.pricing.milestoneLabel} (simulated)`} v={`−${rs(o.pricing.discount)}`} />}
          <Row k="Taxes (est.)" v={rs(o.pricing.tax)} />
          <Row k="Delivery fee (est.)" v={rs(o.pricing.deliveryFee)} />
          <Row k="Group total" v={rs(o.pricing.total)} bold />
          <Row k="Estimated savings vs separate orders" v={rs(o.pricing.savings)} />
        </dl>
        <p className="mt-3 text-[11px] text-ink-400">Order created {dateTime(o.createdAt)}. This is a simulated order. No real restaurant order or payment was made.</p>
      </Card>
    </div>
  );
}

function Row({ k, v, bold }: { k: string; v: string; bold?: boolean }) {
  return <div className={cn('flex justify-between', bold && 'font-extrabold')}><dt className="text-ink-500">{k}</dt><dd className="font-semibold">{v}</dd></div>;
}
