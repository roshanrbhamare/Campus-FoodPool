import { Minus, Plus } from 'lucide-react';
import { Badge, Img, VegMark } from './ui/primitives';
import { Button } from './ui/button';
import { rs } from '@/lib/utils';
import type { MenuItem } from '@/types';

/** Restaurant menu with add controls. `qtyOf` returns the viewer's quantity already in the pool cart. */
export function MenuList({
  menu,
  onAdd,
  onDec,
  qtyOf,
  disabled,
  pendingId,
  vegOnly,
}: {
  menu: { category: string; items: MenuItem[] }[];
  onAdd?: (item: MenuItem) => void;
  onDec?: (item: MenuItem) => void;
  qtyOf?: (menuItemId: string) => number;
  disabled?: boolean;
  pendingId?: string;
  vegOnly?: boolean;
}) {
  return (
    <div className="space-y-6">
      {menu.map((g) => {
        const items = vegOnly ? g.items.filter((i) => i.isVeg) : g.items;
        if (items.length === 0) return null;
        return (
          <section key={g.category}>
            <h3 className="mb-2 text-[15px] font-extrabold">{g.category} <span className="text-ink-400">({items.length})</span></h3>
            <div className="divide-y divide-ink-100 rounded-2xl bg-white ring-1 ring-ink-200/60">
              {items.map((item) => {
                const qty = qtyOf?.(item.id) ?? 0;
                return (
                  <div key={item.id} className="flex gap-4 p-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <VegMark isVeg={item.isVeg} />
                        {item.isBestseller && <Badge tone="brand">★ Bestseller</Badge>}
                      </div>
                      <p className="mt-1 font-bold text-ink-900">{item.name}</p>
                      <p className="text-sm font-semibold text-ink-700">{rs(item.price)}</p>
                      {item.description && <p className="mt-1 line-clamp-2 text-xs text-ink-500">{item.description}</p>}
                      {!item.isAvailable && <p className="mt-1 text-xs font-semibold text-red-600">Currently unavailable</p>}
                    </div>
                    <div className="relative h-24 w-28 shrink-0">
                      <Img src={item.image} alt={item.name} className="h-24 w-28 rounded-xl" />
                      {onAdd && item.isAvailable && (
                        <div className="absolute -bottom-3 left-1/2 -translate-x-1/2">
                          {qty > 0 ? (
                            <div className="flex h-9 items-center overflow-hidden rounded-xl bg-white shadow-md ring-1 ring-ink-200">
                              <button className="flex h-9 w-8 items-center justify-center text-brand-600 hover:bg-brand-50 disabled:opacity-40" onClick={() => onDec?.(item)} disabled={disabled || pendingId === item.id} aria-label={`Remove one ${item.name}`}><Minus className="h-4 w-4" /></button>
                              <span className="w-6 text-center text-sm font-extrabold text-brand-600">{qty}</span>
                              <button className="flex h-9 w-8 items-center justify-center text-brand-600 hover:bg-brand-50 disabled:opacity-40" onClick={() => onAdd(item)} disabled={disabled || pendingId === item.id} aria-label={`Add one ${item.name}`}><Plus className="h-4 w-4" /></button>
                            </div>
                          ) : (
                            <Button variant="outline" size="sm" className="h-9 w-24 border-ink-200 font-extrabold text-brand-600 shadow-md" onClick={() => onAdd(item)} disabled={disabled} loading={pendingId === item.id}>ADD</Button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
