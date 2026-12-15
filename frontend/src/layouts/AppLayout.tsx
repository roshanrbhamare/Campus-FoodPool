import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { BarChart3, Home, LogOut, Plus, Receipt, Sparkles, Store, User as UserIcon, Users, Wifi, WifiOff } from 'lucide-react';
import { Logo } from '@/components/Logo';
import { AssistantPanel } from '@/components/AssistantPanel';
import { Avatar, Spinner } from '@/components/ui/primitives';
import { Button } from '@/components/ui/button';
import { useAuth, useSetSession } from '@/hooks/useAuth';
import { authService } from '@/services';
import { useUi } from '@/store/ui';
import { disconnectSocket, useSocketConnection } from '@/hooks/useRealtime';
import { cn } from '@/lib/utils';

const NAV = [
  { to: '/home', label: 'Home', icon: Home },
  { to: '/pools', label: 'FoodPools', icon: Users },
  { to: '/restaurants', label: 'Restaurants', icon: Store },
  { to: '/orders', label: 'Orders', icon: Receipt },
];

export function RequireAuth({ admin }: { admin?: boolean }) {
  const { user, isLoading } = useAuth();
  const loc = useLocation();
  if (isLoading) return <div className="flex h-screen items-center justify-center"><Spinner className="h-7 w-7" /></div>;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
  if (admin && user.role !== 'admin') return <Navigate to="/home" replace />;
  return <Outlet />;
}

export function AppLayout() {
  const { user } = useAuth();
  const setSession = useSetSession();
  const navigate = useNavigate();
  const { openAssistant, socketConnected, assistantOpen } = useUi();
  const logout = useMutation({
    mutationFn: authService.logout,
    onSettled: () => {
      disconnectSocket();
      setSession(null);
      navigate('/login');
    },
  });
  const isAdmin = user?.role === 'admin';
  useSocketConnection(!!user);

  return (
    <div className="min-h-screen pb-20 md:pb-0">
      <div className="bg-ink-900 px-4 py-1.5 text-center text-[11px] font-medium text-white/80">
        Prototype for Swiggy Food for Thought 2.0 · Payments, order placement and tracking are <b className="text-brand-300">simulated</b> · Restaurant data is demo data
      </div>
      <header className="sticky top-0 z-40 border-b border-ink-200/70 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
          <div className="flex items-center gap-8">
            <Logo to="/home" />
            <nav className="hidden items-center gap-1 md:flex">
              {NAV.map((n) => (
                <NavLink key={n.to} to={n.to} className={({ isActive }) => cn('rounded-lg px-3 py-2 text-sm font-semibold transition', isActive ? 'bg-brand-50 text-brand-600' : 'text-ink-500 hover:text-ink-900')}>
                  {n.label}
                </NavLink>
              ))}
              {isAdmin && (
                <NavLink to="/admin" className={({ isActive }) => cn('rounded-lg px-3 py-2 text-sm font-semibold transition', isActive ? 'bg-ink-900 text-white' : 'text-ink-500 hover:text-ink-900')}>
                  Admin
                </NavLink>
              )}
            </nav>
          </div>
          <div className="flex items-center gap-2">
            <span title={socketConnected ? 'Live updates on' : 'Live updates offline: refreshing every 10s'} className={cn('hidden items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold sm:inline-flex', socketConnected ? 'bg-emerald-50 text-emerald-700' : 'bg-ink-100 text-ink-500')}>
              {socketConnected ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
              {socketConnected ? 'Live' : 'Polling'}
            </span>
            <Button size="sm" className="hidden md:inline-flex" onClick={() => navigate('/pools/new')}><Plus className="h-4 w-4" />Create FoodPool</Button>
            <Link to="/profile" className="flex items-center gap-2 rounded-full p-0.5 hover:bg-ink-100" aria-label="Profile">
              <Avatar name={user?.name} color={user?.avatarColor} size={34} />
            </Link>
            <button onClick={() => logout.mutate()} className="hidden rounded-lg p-2 text-ink-500 hover:bg-ink-100 md:block" aria-label="Log out" title="Log out"><LogOut className="h-4 w-4" /></button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-5 md:py-8">
        <Outlet />
      </main>

      {!assistantOpen && (
        <button onClick={() => openAssistant()} className="pulse-ring fixed bottom-20 right-4 z-40 flex h-13 items-center gap-2 rounded-full bg-ink-900 px-4 py-3 text-sm font-bold text-white shadow-[var(--shadow-lift)] md:bottom-6 md:right-6" aria-label="Open FoodPool assistant">
          <Sparkles className="h-4 w-4 text-brand-300" /><span className="hidden sm:inline">Ask FoodPool AI</span>
        </button>
      )}
      <AssistantPanel />

      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-ink-200 bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
        {[NAV[0], NAV[1]].map((n) => <MobileTab key={n.to} {...n} />)}
        <Link to="/pools/new" className="flex flex-col items-center justify-center" aria-label="Create FoodPool">
          <span className="-mt-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-500 text-white shadow-lg shadow-brand-500/40"><Plus className="h-6 w-6" /></span>
        </Link>
        <MobileTab {...NAV[3]} />
        {isAdmin ? <MobileTab to="/admin" label="Admin" icon={BarChart3} /> : <MobileTab to="/profile" label="Profile" icon={UserIcon} />}
      </nav>
    </div>
  );
}

function MobileTab({ to, label, icon: Icon }: { to: string; label: string; icon: typeof Home }) {
  return (
    <NavLink to={to} className={({ isActive }) => cn('flex flex-col items-center gap-0.5 py-2 text-[10.5px] font-semibold', isActive ? 'text-brand-600' : 'text-ink-400')}>
      <Icon className="h-5 w-5" />
      {label}
    </NavLink>
  );
}
