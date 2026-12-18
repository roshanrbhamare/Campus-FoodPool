import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CheckCircle2, CircleAlert, Smartphone, Wallet, XCircle } from 'lucide-react';
import { orderService } from '@/services';
import { Button } from '@/components/ui/button';
import { Card, EmptyState, ErrorState, SimBadge, Skeleton } from '@/components/ui/primitives';
import { cn, dateTime, rs } from '@/lib/utils';
import type { Order } from '@/types';

/** Simulated payment for the viewer's own contribution. Never collects card/UPI details. */
export default function PaymentPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [method, setMethod] = useState<'upi' | 'wallet'>('upi');
  const order = useQuery({ queryKey: ['order', id], queryFn: () => orderService.get(id) });
  const pay = useMutation({
    mutationFn: (outcome: 'success' | 'failure') => orderService.pay(id, outcome),
    onSuccess: (r) => {
      qc.setQueryData(['order', id], r.order);
      qc.invalidateQueries({ queryKey: ['orders'] });
    },
  });

  if (order.isLoading) return <Skeleton className="mx-auto h-[500px] max-w-lg" />;
  if (order.isError) return <ErrorState error={order.error} />;
  const o = order.data as Order;
  const mine = o.viewer.myContribution;
  const payment = o.contributions.find((c) => c.isMe)?.payment;
  if (!mine) return <EmptyState title="Nothing to pay" body="You didn't add items to this order." action={<Button onClick={() => navigate(`/orders/${id}`)}>View order</Button>} />;

  const status = payment?.status ?? 'pending';
  return (
    <div className="mx-auto max-w-lg space-y-5">
      <button onClick={() => navigate(`/orders/${id}`)} className="inline-flex items-center gap-1 text-sm font-semibold text-ink-500 hover:text-ink-900"><ArrowLeft className="h-4 w-4" />Order</button>
      <Card className="overflow-hidden">
        <div className={cn('p-6 text-center text-white', status === 'success' ? 'bg-veg' : status === 'failed' ? 'bg-nonveg' : 'bg-gradient-to-br from-brand-500 to-brand-400')}>
          {status === 'success' ? <CheckCircle2 className="mx-auto h-12 w-12" /> : status === 'failed' ? <XCircle className="mx-auto h-12 w-12" /> : <Wallet className="mx-auto h-12 w-12" />}
          <p className="mt-2 text-sm font-semibold opacity-90">{status === 'success' ? 'Payment successful' : status === 'failed' ? 'Payment failed' : 'Payment pending'}</p>
          <p className="text-3xl font-extrabold">{rs(mine.total)}</p>
          <p className="mt-1 text-xs opacity-85">Your share of {o.foodPool.name} · {o.restaurant.name}</p>
        </div>
        <div className="space-y-4 p-5">
          <div className="flex items-center justify-between"><p className="text-sm font-extrabold">Payment summary</p><SimBadge>Simulated transaction</SimBadge></div>
          <dl className="space-y-1 text-sm">
            <Row k="Your food" v={rs(mine.foodValue)} />
            {mine.discountShare > 0 && <Row k="Group discount share" v={`−${rs(mine.discountShare)}`} />}
            <Row k="Tax share" v={rs(mine.taxShare)} />
            <Row k="Delivery share" v={rs(mine.deliveryShare)} />
            <div className="border-t border-dashed border-ink-200 pt-1"><Row k="Total" v={rs(mine.total)} bold /></div>
            {mine.savings > 0 && <p className="text-xs font-semibold text-emerald-600">You save about {rs(mine.savings)} vs ordering alone (estimate)</p>}
          </dl>

          {status === 'success' ? (
            <div className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">
              <p className="font-bold">Paid · {payment?.simulatedTransactionId}</p>
              <p className="text-xs">{payment?.updatedAt ? dateTime(payment.updatedAt) : ''} · {payment?.method === 'simulated_cash' ? 'Recorded by organizer as cash' : 'Simulated UPI'}</p>
            </div>
          ) : o.status !== 'awaiting_payment' ? (
            <p className="rounded-xl bg-ink-50 p-3 text-sm text-ink-500">Payments are closed for this order.</p>
          ) : (
            <>
              {status === 'failed' && <p className="flex items-center gap-2 rounded-xl bg-red-50 p-3 text-sm text-red-700"><CircleAlert className="h-4 w-4" />The simulated payment failed. You can retry.</p>}
              <div className="grid grid-cols-2 gap-2">
                {([['upi', 'UPI (simulated)', Smartphone], ['wallet', 'Wallet (simulated)', Wallet]] as const).map(([m, label, Icon]) => (
                  <button key={m} onClick={() => setMethod(m)} className={cn('flex items-center gap-2 rounded-xl p-3 text-sm font-bold ring-1', method === m ? 'bg-brand-50 text-brand-700 ring-brand-400' : 'ring-ink-200')}><Icon className="h-4 w-4" />{label}</button>
                ))}
              </div>
              <p className="text-xs text-ink-500">This prototype never asks for card, UPI PIN or bank details. Choose an outcome to demonstrate both paths.</p>
              <Button size="lg" variant="success" className="w-full" loading={pay.isPending && pay.variables === 'success'} disabled={pay.isPending} onClick={() => pay.mutate('success')}>Simulate successful payment</Button>
              <Button variant="outline" className="w-full" loading={pay.isPending && pay.variables === 'failure'} disabled={pay.isPending} onClick={() => pay.mutate('failure')}>Simulate failed payment</Button>
              {pay.error && <p className="text-sm text-red-600">{pay.error.message}</p>}
            </>
          )}
          <Link to={`/orders/${id}`}><Button variant="ghost" className="w-full">Track order</Button></Link>
        </div>
      </Card>
    </div>
  );
}

function Row({ k, v, bold }: { k: string; v: string; bold?: boolean }) {
  return <div className={cn('flex justify-between', bold && 'text-base font-extrabold')}><dt className="text-ink-500">{k}</dt><dd className="font-semibold">{v}</dd></div>;
}
