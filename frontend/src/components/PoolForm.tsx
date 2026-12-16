import { useMemo, useState, type FormEvent } from 'react';
import { Button } from './ui/button';
import { Field, Img, Input, Select, Textarea } from './ui/primitives';
import { cn, rs, toLocalInput } from '@/lib/utils';
import type { RestaurantCard } from '@/types';

export interface PoolFormValues {
  name: string;
  restaurantId: string;
  location: string;
  maxMembers: number;
  targetValue: number; // rupees
  targetDiscountPercent: string;
  joinDeadline: string; // datetime-local
  pickupTime: string;
  instructions: string;
}

export function defaultPoolValues(hostel: string, restaurantId = ''): PoolFormValues {
  const now = Date.now();
  return {
    name: '',
    restaurantId,
    location: hostel,
    maxMembers: 8,
    targetValue: 1000,
    targetDiscountPercent: '',
    joinDeadline: toLocalInput(new Date(now + 45 * 60_000)),
    pickupTime: toLocalInput(new Date(now + 100 * 60_000)),
    instructions: '',
  };
}

export function validatePool(v: PoolFormValues, opts: { minMembers?: number; requireFuture?: boolean; requireRestaurant?: boolean } = {}) {
  const e: Partial<Record<keyof PoolFormValues, string>> = {};
  if (v.name.trim().length < 3) e.name = 'At least 3 characters';
  if (opts.requireRestaurant !== false && !v.restaurantId) e.restaurantId = 'Choose a restaurant';
  if (!v.location) e.location = 'Choose a pickup location';
  const min = Math.max(2, opts.minMembers ?? 2);
  if (!Number.isInteger(+v.maxMembers) || v.maxMembers < min || v.maxMembers > 20) e.maxMembers = `Between ${min} and 20`;
  if (!(v.targetValue >= 100 && v.targetValue <= 20000)) e.targetValue = 'Between ₹100 and ₹20,000';
  if (v.targetDiscountPercent && !(+v.targetDiscountPercent >= 0 && +v.targetDiscountPercent <= 50)) e.targetDiscountPercent = '0 to 50%';
  const d = new Date(v.joinDeadline).getTime();
  const p = new Date(v.pickupTime).getTime();
  if (!v.joinDeadline || Number.isNaN(d)) e.joinDeadline = 'Pick a deadline';
  else if (opts.requireFuture !== false && d < Date.now() + 5 * 60_000) e.joinDeadline = 'At least 5 minutes from now';
  else if (d > Date.now() + 48 * 3600_000) e.joinDeadline = 'Within 48 hours';
  if (!v.pickupTime || Number.isNaN(p)) e.pickupTime = 'Pick a pickup time';
  else if (p <= d) e.pickupTime = 'Must be after the joining deadline';
  return e;
}

export function toPayload(v: PoolFormValues) {
  return {
    name: v.name.trim(),
    restaurantId: v.restaurantId || undefined,
    location: v.location,
    maxMembers: Number(v.maxMembers),
    targetValue: Number(v.targetValue),
    targetDiscountPercent: v.targetDiscountPercent === '' ? undefined : Number(v.targetDiscountPercent),
    joinDeadline: new Date(v.joinDeadline).toISOString(),
    pickupTime: new Date(v.pickupTime).toISOString(),
    instructions: v.instructions.trim(),
  };
}

export function PoolForm({
  initial,
  restaurants,
  locations,
  submitLabel,
  onSubmit,
  loading,
  serverError,
  lockRestaurant,
  minMembers,
}: {
  initial: PoolFormValues;
  restaurants?: RestaurantCard[];
  locations: string[];
  submitLabel: string;
  onSubmit: (v: PoolFormValues, dirtyDeadline: boolean) => void;
  loading?: boolean;
  serverError?: string;
  lockRestaurant?: boolean;
  minMembers?: number;
}) {
  const [v, setV] = useState(initial);
  const [errors, setErrors] = useState<Partial<Record<keyof PoolFormValues, string>>>({});
  const selected = useMemo(() => restaurants?.find((r) => r.id === v.restaurantId), [restaurants, v.restaurantId]);
  const set = <K extends keyof PoolFormValues>(k: K, val: PoolFormValues[K]) => setV((x) => ({ ...x, [k]: val }));
  const deadlineDirty = v.joinDeadline !== initial.joinDeadline;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const errs = validatePool(v, { minMembers, requireFuture: !lockRestaurant || deadlineDirty, requireRestaurant: !lockRestaurant });
    setErrors(errs);
    if (Object.keys(errs).length === 0) onSubmit(v, deadlineDirty);
  };

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      <Field label="FoodPool name" error={errors.name} htmlFor="pname">
        <Input id="pname" value={v.name} onChange={(e) => set('name', e.target.value)} invalid={!!errors.name} placeholder="Friday Night Feast" maxLength={60} />
      </Field>
      {!lockRestaurant && (
        <Field label="Restaurant" error={errors.restaurantId} htmlFor="prest">
          <Select id="prest" value={v.restaurantId} onChange={(e) => set('restaurantId', e.target.value)} invalid={!!errors.restaurantId}>
            <option value="">Choose a restaurant…</option>
            {restaurants?.map((r) => <option key={r.id} value={r.id}>{r.name} · {r.cuisines.slice(0, 2).join(', ')}</option>)}
          </Select>
          {selected && (
            <div className="mt-2 flex items-center gap-3 rounded-xl bg-ink-50 p-2.5">
              <Img src={selected.image} alt="" className="h-12 w-12 rounded-lg" />
              <div className="text-xs">
                <p className="font-bold text-ink-900">{selected.name}</p>
                <p className="text-ink-500">{selected.rating}★ · {selected.deliveryEstimateMins} min · {rs(selected.costForTwo)} for two (demo)</p>
              </div>
            </div>
          )}
        </Field>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Pickup location (hostel / block)" error={errors.location} htmlFor="ploc">
          <Select id="ploc" value={v.location} onChange={(e) => set('location', e.target.value)} invalid={!!errors.location}>
            {locations.map((l) => <option key={l}>{l}</option>)}
          </Select>
        </Field>
        <Field label="Maximum participants" error={errors.maxMembers} htmlFor="pmax">
          <Input id="pmax" type="number" min={2} max={20} value={v.maxMembers} onChange={(e) => set('maxMembers', Number(e.target.value))} invalid={!!errors.maxMembers} />
        </Field>
      </div>
      <Field label="Minimum target order value (₹)" error={errors.targetValue} hint="The pool shows progress toward this. Group offers unlock at ₹500 / ₹1,000 / ₹1,500 (simulated)." htmlFor="ptarget">
        <Input id="ptarget" type="number" min={100} step={50} value={v.targetValue} onChange={(e) => set('targetValue', Number(e.target.value))} invalid={!!errors.targetValue} />
        <div className="mt-2 flex gap-2">
          {[500, 1000, 1500].map((t) => (
            <button type="button" key={t} onClick={() => set('targetValue', t)} className={cn('rounded-full px-3 py-1 text-xs font-bold ring-1', v.targetValue === t ? 'bg-brand-500 text-white ring-brand-500' : 'bg-white text-ink-700 ring-ink-200')}>{rs(t * 100)}</button>
          ))}
        </div>
      </Field>
      <Field label="Target discount (optional, %)" error={errors.targetDiscountPercent} hint="Shown to members as the group's goal" htmlFor="pdisc">
        <Input id="pdisc" type="number" min={0} max={50} value={v.targetDiscountPercent} onChange={(e) => set('targetDiscountPercent', e.target.value)} invalid={!!errors.targetDiscountPercent} placeholder="e.g. 10" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Joining deadline" error={errors.joinDeadline} htmlFor="pdead">
          <Input id="pdead" type="datetime-local" value={v.joinDeadline} onChange={(e) => set('joinDeadline', e.target.value)} invalid={!!errors.joinDeadline} />
        </Field>
        <Field label="Expected pickup time" error={errors.pickupTime} htmlFor="ppick">
          <Input id="ppick" type="datetime-local" value={v.pickupTime} onChange={(e) => set('pickupTime', e.target.value)} invalid={!!errors.pickupTime} />
        </Field>
      </div>
      <Field label="Organizer instructions" hint="Where to meet, how to pay you back, anything else" htmlFor="pinst">
        <Textarea id="pinst" rows={3} maxLength={500} value={v.instructions} onChange={(e) => set('instructions', e.target.value)} placeholder="Pickup at Block A gate. Add your items before 8:30 PM." />
      </Field>
      {serverError && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{serverError}</p>}
      <Button type="submit" size="lg" className="w-full" loading={loading}>{submitLabel}</Button>
    </form>
  );
}
