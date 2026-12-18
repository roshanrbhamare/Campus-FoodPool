import { useState } from 'react';
import { Link } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Receipt, Users } from 'lucide-react';
import { orderService } from '@/services';
import { Button } from '@/components/ui/button';
import { Badge, Card, EmptyState, ErrorState, Img, Skeleton } from '@/components/ui/primitives';
import { dateTime, rs } from '@/lib/utils';

export default function OrderHistoryPage() {
  const [page, setPage] = useState(1);
  const q = useQuery({ queryKey: ['orders', 'history', page], queryFn: () => orderService.history(page), placeholderData: keepPreviousData });
  const totalSaved = q.data?.data.reduce((a, o) => a + o.mySavings, 0) ?? 0;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Your orders</h1>
        <p className="text-sm text-ink-500">Every FoodPool order you were part of.</p>
      </div>
      {q.data && q.data.data.length > 0 && (
        <Card className="flex items-center gap-4 bg-emerald-50 p-4 ring-emerald-100">
          <span className="text-3xl">🪙</span>
          <div><p className="text-xs font-bold uppercase tracking-wider text-emerald-700">Estimated savings on this page</p><p className="text-xl font-extrabold text-emerald-700">{rs(totalSaved)}</p><p className="text-[11px] text-ink-500">vs. ordering the same food alone (prototype estimate)</p></div>
        </Card>
      )}
      {q.isLoading ? <div className="space-y-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-28" />)}</div> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : q.data!.data.length === 0 ? (
        <EmptyState icon={<Receipt className="h-6 w-6" />} title="No orders yet" body="Join a FoodPool and your group orders will show up here." action={<Link to="/pools"><Button>Explore FoodPools</Button></Link>} />
      ) : (
        <div className="space-y-3">
          {q.data!.data.map((o) => (
            <Link key={o.id} to={`/orders/${o.id}`} className="block">
              <Card className="flex gap-4 p-4 transition hover:shadow-[var(--shadow-lift)]">
                <Img src={o.restaurant.image} alt="" className="h-16 w-16 shrink-0 rounded-xl" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-bold">{o.foodPool.name}</p>
                      <p className="truncate text-xs text-ink-500">{o.restaurant.name} · {dateTime(o.createdAt)}</p>
                    </div>
                    <Badge tone={o.status === 'completed' ? 'neutral' : o.status === 'awaiting_payment' ? 'amber' : 'brand'}>{o.statusLabel}</Badge>
                  </div>
                  <p className="mt-1 line-clamp-1 text-sm text-ink-700">{o.myItems.join(', ')}</p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                    <span className="font-extrabold text-ink-900">You: {rs(o.myTotal)}</span>
                    {o.mySavings > 0 && <span className="font-semibold text-emerald-600">saved ~{rs(o.mySavings)}</span>}
                    <span className="inline-flex items-center gap-1 text-ink-500"><Users className="h-3 w-3" />{o.participantCount} · group {rs(o.groupTotal)}</span>
                    {o.myPaymentStatus !== 'success' && <span className="font-semibold text-brand-600">Payment {o.myPaymentStatus}</span>}
                  </div>
                </div>
              </Card>
            </Link>
          ))}
          {(q.data!.meta?.totalPages ?? 1) > 1 && (
            <div className="flex justify-center gap-3">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
              <Button variant="outline" size="sm" disabled={page >= (q.data!.meta?.totalPages ?? 1)} onClick={() => setPage((p) => p + 1)}>Next</Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
