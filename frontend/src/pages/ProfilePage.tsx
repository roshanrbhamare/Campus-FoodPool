import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { BadgeCheck, LogOut, ShieldAlert } from 'lucide-react';
import { authService, metaService, restaurantService } from '@/services';
import { useAuth, useSetSession } from '@/hooks/useAuth';
import { disconnectSocket } from '@/hooks/useRealtime';
import { Button } from '@/components/ui/button';
import { Avatar, Badge, Card, Field, Input, Select } from '@/components/ui/primitives';
import { cn } from '@/lib/utils';

export default function ProfilePage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const setSession = useSetSession();
  const navigate = useNavigate();
  const meta = useQuery({ queryKey: ['meta'], queryFn: metaService.get, staleTime: Infinity });
  const restaurants = useQuery({ queryKey: ['restaurants', 'all'], queryFn: () => restaurantService.list({ limit: 50 }) });
  const cuisines = (restaurants.data?.meta?.cuisines as string[] | undefined) ?? [];
  const [form, setForm] = useState({ name: '', hostel: '', phone: '', diet: 'any', cuisines: [] as string[], budget: 250 });
  const [errors, setErrors] = useState<Record<string, string>>({});
  useEffect(() => {
    if (user) setForm({ name: user.name, hostel: user.hostel, phone: user.phone, diet: user.preferences.diet, cuisines: user.preferences.cuisines, budget: user.preferences.budgetPerOrder / 100 });
  }, [user]);

  const save = useMutation({
    mutationFn: () => authService.updateProfile({ name: form.name, hostel: form.hostel, phone: form.phone, preferences: { diet: form.diet, cuisines: form.cuisines, budgetPerOrder: form.budget } }),
    onSuccess: (u) => { qc.setQueryData(['me'], u); qc.invalidateQueries({ queryKey: ['pools', 'recommended'] }); toast.success('Profile saved'); },
    onError: (e: Error) => toast.error(e.message),
  });
  const verify = useMutation({ mutationFn: authService.verify, onSuccess: (u) => { qc.setQueryData(['me'], u); toast.success('Marked as verified (simulated)'); }, onError: (e: Error) => toast.error(e.message) });
  const logout = useMutation({ mutationFn: authService.logout, onSettled: () => { disconnectSocket(); setSession(null); navigate('/login'); } });

  if (!user) return null;
  const locations = meta.data?.campuses.find((c) => c.name === user.college)?.locations ?? [user.hostel];
  const verified = user.verification?.status === 'simulated_verified';
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (form.name.trim().length < 2) errs.name = 'Enter your name';
    if (form.phone && !/^[6-9]\d{9}$/.test(form.phone)) errs.phone = 'Enter a valid 10-digit number';
    if (!(form.budget >= 50 && form.budget <= 5000)) errs.budget = '₹50 to ₹5,000';
    setErrors(errs);
    if (!Object.keys(errs).length) save.mutate();
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Card className="flex items-center gap-4 p-5">
        <Avatar name={user.name} color={user.avatarColor} size={60} />
        <div className="min-w-0 flex-1">
          <p className="text-xl font-extrabold">{user.name}</p>
          <p className="truncate text-sm text-ink-500">{user.email}</p>
          <p className="text-sm text-ink-500">{user.college} · {user.hostel}</p>
        </div>
        {user.role === 'admin' && <Badge tone="dark">Admin</Badge>}
      </Card>
      <Card className={cn('flex flex-wrap items-center gap-3 p-4', verified ? 'bg-emerald-50 ring-emerald-100' : 'bg-amber-50 ring-amber-100')}>
        {verified ? <BadgeCheck className="h-6 w-6 text-emerald-600" /> : <ShieldAlert className="h-6 w-6 text-amber-600" />}
        <div className="flex-1">
          <p className="font-bold">{verified ? 'Student status verified (simulated)' : 'Student status not verified'}</p>
          <p className="text-xs text-ink-500">Prototype only: verification checks the email domain. No college records are contacted.</p>
        </div>
        {!verified && <Button size="sm" loading={verify.isPending} onClick={() => verify.mutate()}>Verify (simulated)</Button>}
      </Card>
      <Card className="p-5">
        <form onSubmit={submit} className="space-y-4" noValidate>
          <p className="font-extrabold">Profile & preferences</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Name" error={errors.name}><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} invalid={!!errors.name} /></Field>
            <Field label="Hostel / block"><Select value={form.hostel} onChange={(e) => setForm({ ...form, hostel: e.target.value })}>{locations.map((l) => <option key={l}>{l}</option>)}</Select></Field>
            <Field label="Mobile" error={errors.phone}><Input inputMode="numeric" maxLength={10} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} invalid={!!errors.phone} /></Field>
            <Field label="Usual budget per order (₹)" error={errors.budget}><Input type="number" value={form.budget} onChange={(e) => setForm({ ...form, budget: Number(e.target.value) })} invalid={!!errors.budget} /></Field>
          </div>
          <Field label="Diet">
            <div className="flex gap-2">
              {(['any', 'veg', 'non-veg'] as const).map((d) => <button type="button" key={d} onClick={() => setForm({ ...form, diet: d })} className={cn('h-9 rounded-full px-4 text-sm font-bold capitalize ring-1', form.diet === d ? 'bg-ink-900 text-white ring-ink-900' : 'ring-ink-200')}>{d === 'any' ? 'No preference' : d}</button>)}
            </div>
          </Field>
          <Field label="Favourite cuisines" hint="Used by Smart FoodPool Matching">
            <div className="flex flex-wrap gap-2">
              {cuisines.map((c) => {
                const on = form.cuisines.includes(c);
                return <button type="button" key={c} onClick={() => setForm({ ...form, cuisines: on ? form.cuisines.filter((x) => x !== c) : [...form.cuisines, c].slice(0, 10) })} className={cn('h-8 rounded-full px-3 text-xs font-bold ring-1', on ? 'bg-brand-500 text-white ring-brand-500' : 'ring-ink-200')}>{c}</button>;
              })}
            </div>
          </Field>
          <Button type="submit" loading={save.isPending}>Save changes</Button>
        </form>
      </Card>
      <Button variant="outline" className="w-full" onClick={() => logout.mutate()}><LogOut className="h-4 w-4" />Log out</Button>
    </div>
  );
}
