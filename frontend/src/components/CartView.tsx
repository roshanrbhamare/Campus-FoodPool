import { Minus, Plus, Trash2, Info, PiggyBank, User as UserIcon, Users } from 'lucide-react';
import { Avatar, Badge, Card, EmptyState, Img, VegMark } from './ui/primitives';
import { cn, rs } from '@/lib/utils';
import type { Cart, CartLine, MemberBreakdown } from '@/types';

export function ContributionSummary({ cart }: { cart: Cart }) {
  const me = cart.me;
  const p = cart.pricing;
  return (
    <div className="grid gap-3 md:grid-cols-3">
      <Card className="border-l-4 border-brand-500 p-4">
        <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-brand-600"><UserIcon className="h-3.5 w-3.5" />Your contribution</p>
        <p className="mt-1 text-2xl font-extrabold">{rs(me?.total ?? 0)}</p>
        {me && me.foodValue > 0 ? (
          <dl className="mt-2 space-y-0.5 text-xs text-ink-500">
            <Line k="Your food" v={rs(me.foodValue)} />
            {me.discountShare > 0 && <Line k="Group discount share" v={`−${rs(me.discountShare)}`} green />}
            <Line k="Tax share (est.)" v={rs(me.taxShare)} />
            <Line k="Delivery share" v={rs(me.deliveryShare)} />
          </dl>
        ) : <p className="mt-1 text-xs text-ink-500">Add items to see your share.</p>}
      </Card>
      <Card className="p-4">
        <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-ink-500"><Users className="h-3.5 w-3.5" />Group order</p>
        <p className="mt-1 text-2xl font-extrabold">{rs(p.total)}</p>
        <dl className="mt-2 space-y-0.5 text-xs text-ink-500">
          <Line k={`Food (${p.itemCount} items, ${cart.participants.length} people)`} v={rs(p.foodValue)} />
          {p.discount > 0 && <Line k={`${p.currentMilestone?.label ?? 'Group offer'} (simulated)`} v={`−${rs(p.discount)}`} green />}
          <Line k="Estimated taxes" v={rs(p.tax)} />
          <Line k="One delivery fee (est.)" v={rs(p.deliveryFee)} />
        </dl>
      </Card>
      <Card className="bg-emerald-50/60 p-4 ring-emerald-100">
        <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-700"><PiggyBank className="h-3.5 w-3.5" />Potential group savings</p>
        <p className="mt-1 text-2xl font-extrabold text-emerald-700">{rs(p.savings)}</p>
        <p className="mt-2 text-xs text-ink-500">vs. an estimated {rs(p.soloTotal)} if everyone ordered the same food separately{me && me.savings > 0 ? `. You save about ${rs(me.savings)}.` : '.'}</p>
      </Card>
    </div>
  );
}

function Line({ k, v, green }: { k: string; v: string; green?: boolean }) {
  return <div className="flex justify-between gap-2"><dt>{k}</dt><dd className={cn('font-semibold text-ink-700', green && 'text-emerald-600')}>{v}</dd></div>;
}

export function CartView({
  cart,
  canEdit,
  isOrganizer,
  onQty,
  onRemove,
  busyId,
}: {
  cart: Cart;
  canEdit: boolean;
  isOrganizer: boolean;
  onQty: (line: CartLine, qty: number) => void;
  onRemove: (line: CartLine) => void;
  busyId?: string;
}) {
  if (cart.lines.length === 0)
    return <EmptyState title="The shared cart is empty" body="Add items from the menu. Everyone's items show up here in real time." />;

  const ordered = [...cart.participants].sort((a, b) => Number(b.isMe) - Number(a.isMe) || b.foodValue - a.foodValue);
  return (
    <div className="space-y-4">
      <ContributionSummary cart={cart} />
      <div className="space-y-3">
        {ordered.map((m) => <ParticipantBlock key={m.userId} m={m} canEdit={canEdit} isOrganizer={isOrganizer} onQty={onQty} onRemove={onRemove} busyId={busyId} />)}
      </div>
      <details className="rounded-2xl bg-white p-4 text-xs text-ink-500 ring-1 ring-ink-200/60">
        <summary className="flex cursor-pointer items-center gap-1.5 font-bold text-ink-700"><Info className="h-3.5 w-3.5" />How we calculate</summary>
        <ul className="mt-2 list-disc space-y-1 pl-5">{cart.pricing.assumptions.map((a) => <li key={a}>{a}</li>)}<li>All totals are calculated on the server. Your share is never an equal split.</li></ul>
      </details>
    </div>
  );
}

function ParticipantBlock({ m, canEdit, isOrganizer, onQty, onRemove, busyId }: { m: MemberBreakdown; canEdit: boolean; isOrganizer: boolean; onQty: (l: CartLine, q: number) => void; onRemove: (l: CartLine) => void; busyId?: string }) {
  return (
    <Card className={cn('overflow-hidden', m.isMe && 'ring-2 ring-brand-200')}>
      <div className="flex items-center gap-3 border-b border-ink-100 bg-ink-50/60 px-4 py-2.5">
        <Avatar name={m.name} color={m.avatarColor} size={30} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold">{m.isMe ? 'You' : m.name} {m.isOrganizer && <Badge tone="brand" className="ml-1">Organizer</Badge>}</p>
          <p className="text-[11px] text-ink-500">{m.itemCount} item{m.itemCount === 1 ? '' : 's'} · food {rs(m.foodValue)}</p>
        </div>
        <div className="text-right">
          <p className="text-sm font-extrabold">{rs(m.total)}</p>
          <p className="text-[10.5px] text-ink-400">subtotal incl. shares</p>
        </div>
      </div>
      {m.items.length === 0 ? <p className="px-4 py-3 text-xs text-ink-400">No items yet</p> : (
        <ul className="divide-y divide-ink-100">
          {m.items.map((l) => {
            const mine = l.isMine;
            const canChange = canEdit && (mine || isOrganizer);
            return (
              <li key={l.id} className="flex items-center gap-3 px-4 py-2.5">
                <Img src={l.image} alt="" className="h-10 w-10 rounded-lg" />
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 truncate text-sm font-semibold"><VegMark isVeg={l.isVeg} className="h-3.5 w-3.5" />{l.name}</p>
                  <p className="text-xs text-ink-500">{rs(l.price)} × {l.quantity} · added by {mine ? 'you' : l.addedBy.name}</p>
                </div>
                {canChange ? (
                  <div className="flex items-center gap-1">
                    <div className="flex h-8 items-center rounded-lg ring-1 ring-ink-200">
                      <button className="flex h-8 w-7 items-center justify-center text-ink-700 disabled:opacity-30" disabled={busyId === l.id || l.quantity <= 1} onClick={() => onQty(l, l.quantity - 1)} aria-label="Decrease"><Minus className="h-3.5 w-3.5" /></button>
                      <span className="w-5 text-center text-sm font-bold">{l.quantity}</span>
                      <button className="flex h-8 w-7 items-center justify-center text-ink-700 disabled:opacity-30" disabled={busyId === l.id || !mine || l.quantity >= 20} title={!mine ? 'Only the owner can add more' : undefined} onClick={() => onQty(l, l.quantity + 1)} aria-label="Increase"><Plus className="h-3.5 w-3.5" /></button>
                    </div>
                    <button className="rounded-lg p-2 text-ink-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30" disabled={busyId === l.id} onClick={() => onRemove(l)} aria-label={`Remove ${l.name}`}><Trash2 className="h-4 w-4" /></button>
                  </div>
                ) : <span className="text-sm font-bold">{rs(l.subtotal)}</span>}
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
