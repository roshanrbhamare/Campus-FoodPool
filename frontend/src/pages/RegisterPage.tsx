import { useMemo, useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { AuthLayout } from '@/layouts/AuthLayout';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/ui/primitives';
import { authService, metaService } from '@/services';
import { useAuth, useSetSession } from '@/hooks/useAuth';
import { ApiError } from '@/lib/api';

type Form = { name: string; email: string; password: string; college: string; hostel: string; phone: string };

function validateForm(f: Form) {
  const e: Partial<Record<keyof Form, string>> = {};
  if (f.name.trim().length < 2) e.name = 'Enter your full name';
  if (!/^\S+@\S+\.\S+$/.test(f.email)) e.email = 'Enter a valid email';
  if (f.password.length < 8) e.password = 'At least 8 characters';
  if (!f.college) e.college = 'Select your college';
  if (!f.hostel) e.hostel = 'Select your hostel or block';
  if (f.phone && !/^[6-9]\d{9}$/.test(f.phone)) e.phone = 'Enter a valid 10-digit mobile number';
  return e;
}

export default function RegisterPage() {
  const { user } = useAuth();
  const setSession = useSetSession();
  const navigate = useNavigate();
  const meta = useQuery({ queryKey: ['meta'], queryFn: metaService.get, staleTime: Infinity });
  const [form, setForm] = useState<Form>({ name: '', email: '', password: '', college: '', hostel: '', phone: '' });
  const [errors, setErrors] = useState<Partial<Record<keyof Form | 'form', string>>>({});
  const locations = useMemo(() => meta.data?.campuses.find((c) => c.name === form.college)?.locations ?? [], [meta.data, form.college]);

  const register = useMutation({
    mutationFn: () => authService.register({ ...form }),
    onSuccess: ({ user }) => {
      setSession(user);
      toast.success('Welcome to Campus FoodPool!');
      navigate('/home');
    },
    onError: (e: Error) => {
      if (e instanceof ApiError && e.details) setErrors(Object.fromEntries(e.details.map((d) => [d.field, d.message])));
      else setErrors({ form: e.message });
    },
  });

  if (user) return <Navigate to="/home" replace />;
  const set = (k: keyof Form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value, ...(k === 'college' ? { hostel: '' } : {}) }));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const errs = validateForm(form);
    setErrors(errs);
    if (Object.keys(errs).length === 0) register.mutate();
  };

  return (
    <AuthLayout title="Create your account" subtitle="Join FoodPools from your campus in under a minute.">
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field label="Full name" error={errors.name} htmlFor="name"><Input id="name" value={form.name} onChange={set('name')} invalid={!!errors.name} autoComplete="name" /></Field>
        <Field label="College email" error={errors.email} hint="Use your college email for (simulated) student verification" htmlFor="email">
          <Input id="email" type="email" value={form.email} onChange={set('email')} invalid={!!errors.email} autoComplete="email" placeholder="you@iiits.in" />
        </Field>
        <Field label="Password" error={errors.password} htmlFor="password"><Input id="password" type="password" value={form.password} onChange={set('password')} invalid={!!errors.password} autoComplete="new-password" /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="College" error={errors.college} htmlFor="college">
            <Select id="college" value={form.college} onChange={set('college')} invalid={!!errors.college}>
              <option value="">Select…</option>
              {meta.data?.campuses.map((c) => <option key={c.name}>{c.name}</option>)}
            </Select>
          </Field>
          <Field label="Hostel / block" error={errors.hostel} htmlFor="hostel">
            <Select id="hostel" value={form.hostel} onChange={set('hostel')} invalid={!!errors.hostel} disabled={!form.college}>
              <option value="">Select…</option>
              {locations.map((l) => <option key={l}>{l}</option>)}
            </Select>
          </Field>
        </div>
        <Field label="Mobile (optional)" error={errors.phone} htmlFor="phone"><Input id="phone" inputMode="numeric" maxLength={10} value={form.phone} onChange={set('phone')} invalid={!!errors.phone} /></Field>
        {errors.form && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{errors.form}</p>}
        <Button type="submit" size="lg" className="w-full" loading={register.isPending}>Create account</Button>
      </form>
      <p className="mt-4 text-center text-sm text-ink-500">Already have an account? <Link to="/login" className="font-bold text-brand-600">Log in</Link></p>
    </AuthLayout>
  );
}
