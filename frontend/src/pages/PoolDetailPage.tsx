import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ArrowLeft, CalendarClock, ChevronRight, ClipboardList, Leaf, Lock, LogOut, MapPin, Megaphone, Pencil, Share2, ShoppingCart, Sparkles, Users, XCircle } from 'lucide-react';
import { metaService, poolService, restaurantService } from '@/services';
import { useAuth } from '@/hooks/useAuth';
import { useFallbackInterval, usePoolRealtime } from '@/hooks/useRealtime';
import { useUi } from '@/store/ui';
import { MenuList } from '@/components/MenuList';
import { CartView } from '@/components/CartView';
import { Countdown, MilestoneTrack, PoolStatusBadge } from '@/components/PoolBits';
import { InviteShare } from '@/components/InviteShare';
import { PoolForm, toPayload, type PoolFormValues } from '@/components/PoolForm';
import { Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Avatar, Badge, Card, ErrorState, Img, Skeleton, Textarea, VegMark } from '@/components/ui/primitives';
import { clock, cn, dateTime, rs, toLocalInput } from '@/lib/utils';
import type { Cart, CartLine, MenuItem, Pool } from '@/types';

type Tab = 'menu' | 'cart' | 'people';

export default function PoolDetailPage({ initialTab }: { initialTab?: Tab }) {
  const { id = '' } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const openAssistant = useUi((s) => s.openAssistant);
  const poll = useFallbackInterval();
  const [tab, setTab] = useState<Tab>(initialTab ?? 'menu');
  const [dialog, setDialog] = useState<null | 'invite' | 'edit' | 'cancel' | 'close'>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [vegOnly, setVegOnly] = useState(false);
  const [busyId, setBusyId] = useState<string>();
  usePoolRealtime(id, user?.id);

  const pool = useQuery({ queryKey: ['pool', id], queryFn: () => poolService.get(id), refetchInterval: poll });
  const isMember = !!pool.data?.viewer?.isMember;
  const isOrganizer = !!pool.data?.viewer?.isOrganizer;
  const cart = useQuery({ queryKey: ['cart', id], queryFn: () => poolService.cart(id), enabled: isMember || user?.role === 'admin', refetchInterval: poll });
  const restaurant = useQuery({ queryKey: ['restaurant', pool.data?.restaurant.id], queryFn: () => restaurantService.get(pool.data!.restaurant.id), enabled: !!pool.data });
  const meta = useQuery({ queryKey: ['meta'], queryFn: metaService.get, staleTime: Infinity });

  const onCart = (c: Cart) => {
    qc.setQueryData(['cart', id], c);
    qc.invalidateQueries({ queryKey: ['pool', id] });
  };
  const onErr = (e: Error) => toast.error(e.message);
  const refreshAll = () => {
    qc.invalidateQueries({ queryKey: ['pool', id] });
    qc.invalidateQueries({ queryKey: ['cart', id] });
    qc.invalidateQueries({ queryKey: ['pools'] });
  };

  const join = useMutation({ mutationFn: () => poolService.join(id), onSuccess: (p) => { qc.setQueryData(['pool', id], p); refreshAll(); toast.success("You're in! Add your items from the menu."); setTab('menu'); }, onError: onErr });
  const leave = useMutation({ mutationFn: () => poolService.leave(id), onSuccess: () => { refreshAll(); toast('You left the FoodPool'); }, onError: onErr });
  const close = useMutation({ mutationFn: () => poolService.close(id), onSuccess: () => { refreshAll(); setDialog(null); toast.success('Joining closed. Members can still edit their items until checkout.'); }, onError: onErr });
  const cancel = useMutation({ mutationFn: () => poolService.cancel(id, cancelReason || undefined), onSuccess: () => { refreshAll(); setDialog(null); toast('FoodPool cancelled'); }, onError: onErr });
  const update = useMutation({ mutationFn: (body: unknown) => poolService.update(id, body), onSuccess: (p) => { qc.setQueryData(['pool', id], p); refreshAll(); setDialog(null); toast.success('FoodPool updated'); }, onError: onErr });

  const add = useMutation({
    mutationFn: (item: MenuItem) => { setBusyId(item.id); return poolService.addItem(id, item.id, 1); },
    onSuccess: onCart, onError: onErr, onSettled: () => setBusyId(undefined),
  });
  const setQty = useMutation({
    mutationFn: ({ line, qty }: { line: CartLine; qty: number }) => { setBusyId(line.id); return poolService.updateItem(id, line.id, qty); },
    onSuccess: onCart, onError: onErr, onSettled: () => setBusyId(undefined),
  });
  const remove = useMutation({
    mutationFn: (line: CartLine) => { setBusyId(line.id); return poolService.removeItem(id, line.id); },
    onSuccess: onCart, onError: onErr, onSettled: () => setBusyId(undefined),
  });

  if (pool.isLoading) return <div className="space-y-4"><Skeleton className="h-48" /><Skeleton className="h-32" /><Skeleton className="h-96" /></div>;
  if (pool.isError) return <ErrorState error={pool.error} onRetry={() => pool.refetch()} />;
  const p = pool.data!;
  const c = cart.data;
  const canEdit = !!p.viewer?.canEditCart;
  const myLineFor = (menuItemId: string) => c?.lines.find((l) => l.isMine && l.menuItemId === menuItemId);
  const decMenu = (item: MenuItem) => {
    const line = myLineFor(item.id);
    if (!line) return;
    if (line.quantity <= 1) remove.mutate(line);
    else setQty.mutate({ line, qty: line.quantity - 1 });
  };
  const locations = meta.data?.campuses.find((x) => x.name === p.campus)?.locations ?? [p.location];
  const editable = isOrganizer && ['open', 'locked'].includes(p.status);
  const progressValue = c?.pricing.foodValue ?? p.currentValue;

  return (
    <div className="space-y-5 pb-24 md:pb-0">
      <button onClick={() => navigate(-1)} className="inline-flex items-center gap-1 text-sm font-semibold text-ink-500 hover:text-ink-900"><ArrowLeft className="h-4 w-4" />Back</button>

      {/* Header */}
      <Card className="overflow-hidden">
        <div className="relative h-40 md:h-48">
          <Img src={p.restaurant.image} alt={p.restaurant.name} className="h-full w-full" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
          <div className="absolute left-4 top-4 flex gap-2"><PoolStatusBadge status={p.status} deadlinePassed={p.deadlinePassed} />{isOrganizer && <Badge tone="dark">You're the organizer</Badge>}</div>
          <button onClick={() => setDialog('invite')} className="absolute right-4 top-4 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1.5 text-xs font-bold text-ink-900 hover:bg-white"><Share2 className="h-3.5 w-3.5" />Invite</button>
          <div className="absolute bottom-4 left-4 right-4 text-white">
            <h1 className="text-2xl font-extrabold leading-tight md:text-3xl">{p.name}</h1>
            <Link to={`/restaurants/${p.restaurant.id}`} className="text-sm text-white/85 hover:underline">{p.restaurant.name} · {p.restaurant.cuisines.join(', ')}</Link>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 p-4 text-sm md:grid-cols-4">
          <Info icon={MapPin} label="Pickup at" value={p.location} />
          <Info icon={CalendarClock} label="Joining closes" value={p.status === 'open' && !p.deadlinePassed ? <Countdown deadline={p.joinDeadline} className="text-sm" /> : clock(p.joinDeadline)} />
          <Info icon={ShoppingCart} label="Expected pickup" value={clock(p.pickupTime)} />
          <Info icon={Users} label="Organizer" value={p.creator.name} />
        </div>
        {p.instructions && (
          <div className="mx-4 mb-4 flex gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900"><Megaphone className="mt-0.5 h-4 w-4 shrink-0" /><p>{p.instructions}</p></div>
        )}
      </Card>

      {/* Order status banner */}
      {p.orderId && (
        <Link to={`/orders/${p.orderId}`}>
          <Card className="flex items-center gap-3 bg-sky-50 p-4 ring-sky-100">
            <ClipboardList className="h-6 w-6 text-sky-600" />
            <div className="flex-1"><p className="font-bold text-sky-900">Order {p.status === 'completed' ? 'completed' : 'in progress'}</p><p className="text-xs text-sky-800">View order tracking, your contribution and (simulated) payment</p></div>
            <ChevronRight className="h-5 w-5 text-sky-600" />
          </Card>
        </Link>
      )}
      {p.status === 'cancelled' && <Card className="flex items-center gap-3 bg-red-50 p-4 text-red-800 ring-red-100"><XCircle className="h-5 w-5" />This FoodPool was cancelled.</Card>}

      {/* Progress */}
      <Card className="p-4 md:p-5">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-ink-400">Group order progress</p>
            <p className="text-2xl font-extrabold">{rs(progressValue)} <span className="text-base font-semibold text-ink-400">of {rs(p.targetValue)} target</span></p>
          </div>
          <div className="flex gap-4 text-right text-xs">
            <div><p className="font-extrabold text-ink-900 text-lg leading-none">{p.progressPercent}%</p><p className="text-ink-500">to target</p></div>
            <div><p className="font-extrabold text-ink-900 text-lg leading-none">{p.memberCount}/{p.maxMembers}</p><p className="text-ink-500">people</p></div>
            <div><p className="font-extrabold text-ink-900 text-lg leading-none">{p.itemCount}</p><p className="text-ink-500">items</p></div>
          </div>
        </div>
        <MilestoneTrack value={progressValue} target={p.targetValue} milestones={p.milestones} />
        <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-sm">
          <p className="font-semibold text-ink-700">{progressValue >= p.targetValue ? '🎉 Target reached!' : `${rs(p.targetValue - progressValue)} more to reach the target`}</p>
          <Badge tone="amber">Group offers are simulated</Badge>
        </div>
        {c && (
          <div className="mt-3 rounded-xl bg-brand-50 p-3">
            <p className="flex items-start gap-2 text-sm font-semibold text-brand-800"><Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-brand-500" />{c.optimizer.message}</p>
            {canEdit && c.optimizer.suggestions.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {c.optimizer.suggestions.map((s) => (
                  <button key={s.id} disabled={add.isPending} onClick={() => restaurant.data && add.mutate(restaurant.data.menu.flatMap((g) => g.items).find((i) => i.id === s.id)!)} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-bold text-ink-900 ring-1 ring-brand-200 hover:ring-brand-400 disabled:opacity-50">
                    <VegMark isVeg={s.isVeg} className="h-3 w-3" />+ {s.name} · {rs(s.price)}{s.qty > 1 ? ` (×${s.qty} unlocks)` : ''}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          {p.targetDiscountPercent ? <p className="text-xs text-ink-500">Organizer's goal: {p.targetDiscountPercent}% group discount.</p> : <span />}
          {isMember && <Button variant="ghost" size="sm" onClick={() => openAssistant(p.id)}><Sparkles className="h-4 w-4 text-brand-500" />Ask AI about this pool</Button>}
        </div>
      </Card>

      {/* Non-member join panel */}
      {!isMember && user?.role !== 'admin' && (
        <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
          <div className="flex-1">
            <p className="font-extrabold">{p.joinable ? `Join ${p.creator.name.split(' ')[0]}'s FoodPool` : 'This FoodPool is not accepting members'}</p>
            <p className="text-sm text-ink-500">
              {p.joinable ? `${p.spotsLeft} spot${p.spotsLeft === 1 ? '' : 's'} left. You only pay for what you add, plus a fair share of fees.`
                : p.status !== 'open' ? `Status: ${p.status}.` : p.deadlinePassed ? 'The joining deadline has passed.' : 'It is full.'}
            </p>
          </div>
          <Button size="lg" disabled={!p.joinable} loading={join.isPending} onClick={() => join.mutate()}>Join FoodPool</Button>
        </Card>
      )}

      {/* Tabs */}
      <div className="sticky top-16 z-30 -mx-4 bg-ink-50/95 px-4 py-2 backdrop-blur md:static md:mx-0 md:bg-transparent md:p-0">
        <div className="flex gap-1 rounded-2xl bg-white p-1 ring-1 ring-ink-200">
          {([['menu', 'Menu'], ['cart', `Shared cart${c ? ` (${c.pricing.itemCount})` : ''}`], ['people', `People (${p.memberCount})`]] as [Tab, string][]).map(([t, label]) => (
            <button key={t} onClick={() => setTab(t)} className={cn('h-9 flex-1 rounded-xl text-sm font-bold transition', tab === t ? 'bg-brand-500 text-white' : 'text-ink-500 hover:text-ink-900')}>{label}</button>
          ))}
        </div>
      </div>

      {tab === 'menu' && (
        <div>
          <div className="mb-3 flex items-center justify-between">
            <p className="text-sm text-ink-500">{canEdit ? 'Tap ADD to put items in your share of the cart.' : isMember ? 'The cart is frozen.' : 'Join to add items.'}</p>
            <button onClick={() => setVegOnly((v) => !v)} className={cn('inline-flex h-8 items-center gap-1 rounded-full border px-3 text-xs font-bold', vegOnly ? 'border-veg bg-emerald-50 text-veg' : 'border-ink-200 bg-white text-ink-700')}><Leaf className="h-3.5 w-3.5" />Veg only</button>
          </div>
          {restaurant.isLoading ? <Skeleton className="h-96" /> : restaurant.isError ? <ErrorState error={restaurant.error} /> : (
            <MenuList menu={restaurant.data!.menu} vegOnly={vegOnly} onAdd={canEdit ? (i) => add.mutate(i) : undefined} onDec={decMenu} qtyOf={(mid) => myLineFor(mid)?.quantity ?? 0} pendingId={add.isPending ? busyId : undefined} disabled={!canEdit} />
          )}
        </div>
      )}

      {tab === 'cart' && (
        isMember || user?.role === 'admin' ? (
          cart.isLoading ? <Skeleton className="h-96" /> : cart.isError ? <ErrorState error={cart.error} onRetry={() => cart.refetch()} /> : (
            <CartView cart={c!} canEdit={canEdit} isOrganizer={isOrganizer} busyId={busyId} onQty={(line, qty) => setQty.mutate({ line, qty })} onRemove={(line) => remove.mutate(line)} />
          )
        ) : <Card className="p-5 text-sm text-ink-500"><Lock className="mb-2 h-5 w-5" />Join this FoodPool to see the shared cart. Current combined order value: <b className="text-ink-900">{rs(p.currentValue)}</b> from {p.itemCount} items.</Card>
      )}

      {tab === 'people' && <People pool={p} cart={c} />}

      {/* Organizer controls */}
      {isOrganizer && (
        <Card className="p-4">
          <p className="mb-3 text-sm font-extrabold">Organizer controls</p>
          <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
            <Button variant="outline" disabled={!editable} onClick={() => setDialog('edit')}><Pencil className="h-4 w-4" />Edit details</Button>
            <Button variant="outline" disabled={p.status !== 'open'} onClick={() => setDialog('close')}><Lock className="h-4 w-4" />Close joining</Button>
            <Button disabled={!editable || !c || c.lines.length === 0} onClick={() => navigate(`/pools/${p.id}/checkout`)}><ShoppingCart className="h-4 w-4" />Review & checkout</Button>
            <Button variant="danger" disabled={!editable} onClick={() => setDialog('cancel')}><XCircle className="h-4 w-4" />Cancel pool</Button>
          </div>
          {editable && c && c.lines.length === 0 && <p className="mt-2 text-xs text-ink-500">Checkout unlocks once the cart has items.</p>}
        </Card>
      )}
      {isMember && !isOrganizer && ['open', 'locked'].includes(p.status) && (
        <div className="text-center"><Button variant="ghost" size="sm" loading={leave.isPending} onClick={() => { if (confirm('Leave this FoodPool? Your items will be removed.')) leave.mutate(); }}><LogOut className="h-4 w-4" />Leave FoodPool</Button></div>
      )}

      {/* Mobile sticky summary */}
      {isMember && c && c.pricing.itemCount > 0 && tab !== 'cart' && (
        <div className="fixed inset-x-3 bottom-[76px] z-30 md:hidden">
          <button onClick={() => setTab('cart')} className="flex w-full items-center justify-between rounded-2xl bg-veg px-4 py-3 text-white shadow-lg">
            <span className="text-left text-xs"><span className="block text-sm font-extrabold">Your share {rs(c.me?.total ?? 0)}</span>Group {rs(c.pricing.foodValue)} · {c.pricing.itemCount} items</span>
            <span className="flex items-center gap-1 text-sm font-extrabold">View cart<ChevronRight className="h-4 w-4" /></span>
          </button>
        </div>
      )}


      {/* Dialogs */}
      <Dialog open={dialog === 'invite'} onOpenChange={(o) => !o && setDialog(null)} title="Invite friends" description={p.joinable ? 'Anyone on your campus with this link can join until the deadline.' : 'Joining is currently closed for this FoodPool.'}>
        <InviteShare code={p.inviteCode} poolName={p.name} />
      </Dialog>
      <Dialog open={dialog === 'close'} onOpenChange={(o) => !o && setDialog(null)} title="Close joining?" description="No new members can join. Existing members can still edit their items until you check out.">
        <div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setDialog(null)}>Keep open</Button><Button loading={close.isPending} onClick={() => close.mutate()}>Close joining</Button></div>
      </Dialog>
      <Dialog open={dialog === 'cancel'} onOpenChange={(o) => !o && setDialog(null)} title="Cancel this FoodPool?" description="Everyone will see it as cancelled. This cannot be undone.">
        <Textarea rows={2} maxLength={200} value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} placeholder="Reason (optional), e.g. not enough people" />
        <div className="mt-3 flex justify-end gap-2"><Button variant="outline" onClick={() => setDialog(null)}>Keep pool</Button><Button variant="danger" loading={cancel.isPending} onClick={() => cancel.mutate()}>Cancel FoodPool</Button></div>
      </Dialog>
      <Dialog open={dialog === 'edit'} onOpenChange={(o) => !o && setDialog(null)} title="Edit FoodPool" description="Restaurant can't be changed after creation.">
        <PoolForm
          lockRestaurant
          minMembers={p.memberCount}
          initial={editValues(p)}
          locations={locations}
          submitLabel="Save changes"
          loading={update.isPending}
          serverError={update.error?.message}
          onSubmit={(v, deadlineDirty) => {
            const body: Record<string, unknown> = toPayload(v);
            delete body.restaurantId;
            if (!deadlineDirty) delete body.joinDeadline;
            update.mutate(body);
          }}
        />
      </Dialog>
    </div>
  );
}

function editValues(p: Pool): PoolFormValues {
  return {
    name: p.name,
    restaurantId: p.restaurant.id,
    location: p.location,
    maxMembers: p.maxMembers,
    targetValue: p.targetValue / 100,
    targetDiscountPercent: p.targetDiscountPercent ? String(p.targetDiscountPercent) : '',
    joinDeadline: toLocalInput(new Date(p.joinDeadline)),
    pickupTime: toLocalInput(new Date(p.pickupTime)),
    instructions: p.instructions,
  };
}

function Info({ icon: Icon, label, value }: { icon: typeof MapPin; label: string; value: React.ReactNode }) {
  return (
    <div>
      <p className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-ink-400"><Icon className="h-3 w-3" />{label}</p>
      <div className="mt-0.5 font-bold text-ink-900">{value}</div>
    </div>
  );
}

function People({ pool, cart }: { pool: Pool; cart?: Cart }) {
  return (
    <Card className="divide-y divide-ink-100">
      {pool.members.map((m) => {
        const b = cart?.participants.find((x) => x.userId === m.id);
        return (
          <div key={m.id} className="flex items-center gap-3 p-3.5">
            <Avatar name={m.name} color={m.avatarColor} size={36} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold">{m.name} {m.isOrganizer && <Badge tone="brand" className="ml-1">Organizer</Badge>}</p>
              <p className="text-xs text-ink-500">{m.hostel} · joined {dateTime(m.joinedAt)}</p>
            </div>
            {b ? <div className="text-right"><p className="text-sm font-extrabold">{rs(b.total)}</p><p className="text-[11px] text-ink-500">{b.itemCount} items</p></div> : null}
          </div>
        );
      })}
      {!cart && <p className="p-3.5 text-xs text-ink-500">Individual contributions are visible to members.</p>}
    </Card>
  );
}
