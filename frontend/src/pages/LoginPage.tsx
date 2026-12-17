import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { GraduationCap, ShieldCheck, Users } from 'lucide-react';
import { AuthLayout } from '@/layouts/AuthLayout';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/primitives';
import { authService } from '@/services';
import { useAuth, useSetSession } from '@/hooks/useAuth';
import { useDemoLogin } from '@/hooks/useDemoLogin';

export default function LoginPage() {
  const [params] = useSearchParams();
  const next = params.get('next') ?? undefined;
  const { user } = useAuth();
  const setSession = useSetSession();
  const navigate = useNavigate();
  const demo = useDemoLogin(next);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string }>({});

  const login = useMutation({
    mutationFn: () => authService.login(email, password),
    onSuccess: ({ user }) => {
      setSession(user);
      navigate(next ?? (user.role === 'admin' ? '/admin' : '/home'));
    },
    onError: (e: Error) => setErrors({ form: e.message }),
  });

  if (user) return <Navigate to={next ?? '/home'} replace />;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const errs: typeof errors = {};
    if (!/^\S+@\S+\.\S+$/.test(email)) errs.email = 'Enter a valid email';
    if (!password) errs.password = 'Enter your password';
    setErrors(errs);
    if (Object.keys(errs).length === 0) login.mutate();
  };

  return (
    <AuthLayout title="Welcome back" subtitle="Log in to join your hostel's FoodPools.">
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field label="College email" error={errors.email} htmlFor="email">
          <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} invalid={!!errors.email} placeholder="you@college.ac.in" />
        </Field>
        <Field label="Password" error={errors.password} htmlFor="password">
          <Input id="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} invalid={!!errors.password} />
        </Field>
        {errors.form && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{errors.form}</p>}
        <Button type="submit" size="lg" className="w-full" loading={login.isPending}>Log in</Button>
      </form>
      <p className="mt-4 text-center text-sm text-ink-500">New here? <Link to="/register" className="font-bold text-brand-600">Create an account</Link></p>

      <div className="mt-8 rounded-2xl border border-dashed border-brand-200 bg-brand-50/50 p-4">
        <p className="text-sm font-extrabold">One-click demo</p>
        <p className="mt-0.5 text-xs text-ink-500">Seeded accounts at IIIT Sri City. Password for all demo accounts: <code className="rounded bg-white px-1 font-bold">Demo@1234</code></p>
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          {([
            ['student', 'Student', 'Aarav · Block A', GraduationCap],
            ['organizer', 'Organizer', 'Priya · Block A', Users],
            ['admin', 'Ops admin', 'Dashboard', ShieldCheck],
          ] as const).map(([p, label, sub, Icon]) => (
            <button key={p} onClick={() => demo.mutate(p)} disabled={demo.isPending} className="flex flex-col items-start rounded-xl bg-white p-3 text-left ring-1 ring-ink-200 transition hover:ring-brand-400 disabled:opacity-60">
              <Icon className="h-4 w-4 text-brand-500" />
              <span className="mt-1 text-sm font-bold">{label}</span>
              <span className="text-[11px] text-ink-500">{sub}</span>
            </button>
          ))}
        </div>
      </div>
    </AuthLayout>
  );
}
