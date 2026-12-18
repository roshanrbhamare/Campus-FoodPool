import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Activity, CheckCircle2, IndianRupee, PiggyBank, Plug, RotateCcw, ShoppingBag, Users, UsersRound } from 'lucide-react';
import { adminService, authService } from '@/services';
import { Button } from '@/components/ui/button';
import { Badge, Card, ErrorState, SectionTitle, Skeleton } from '@/components/ui/primitives';
import { Dialog } from '@/components/ui/dialog';
import { PoolStatusBadge } from '@/components/PoolBits';
import { dateShort, rs } from '@/lib/utils';
import type { PoolStatus } from '@/types';

const STATUS_COLORS: Record<string, string> = { open: '#1ba672', locked: '#d97706', ordered: '#0ea5e9', completed: '#686b78', cancelled: '#e23744' };

function Kpi({ icon: Icon, label, value, sub }: { icon: typeof Users; label: string; value: string; sub?: string }) {
  return (
    <Card className="p-4">
      <div className="flex items-center gap-2 text-xs font-bold text-ink-500"><span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-50 text-brand-600"><Icon className="h-4 w-4" /></span>{label}</div>
      <p className="mt-2 text-2xl font-extrabold tracking-tight tabular-nums">{value}</p>
      {sub && <p className="text-[11px] text-ink-400">{sub}</p>}
    </Card>
  );
}

export default function AdminDashboardPage() {
  const [days, setDays] = useState(30);
  const [confirmReset, setConfirmReset] = useState(false);
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['admin', 'dashboard', days], queryFn: () => adminService.dashboard(days), refetchInterval: 30_000 });
  const swiggy = useQuery({ queryKey: ['admin', 'swiggy'], queryFn: adminService.swiggyStatus, staleTime: 60_000 });
  const reset = useMutation({
    mutationFn: async () => { await adminService.reset(); const { user } = await authService.demoLogin('admin'); return user; },
    onSuccess: (user) => { qc.clear(); qc.setQueryData(['me'], user); setConfirmReset(false); toast.success('Demo data restored to its initial state'); },
    onError: (e: Error) => toast.error(e.message),
  });

  if (q.isLoading) return <div className="grid gap-4 md:grid-cols-4">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-28" />)}<Skeleton className="h-72 md:col-span-4" /></div>;
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  const d = q.data!;
  const k = d.kpis;
  const activity = d.activity.map((a) => ({ ...a, label: dateShort(a.date), valueRs: Math.round(a.value / 100) }));
  const top = d.topRestaurants.map((r) => ({ ...r, govRs: Math.round(r.gov / 100) }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Operations dashboard</h1>
          <p className="text-sm text-ink-500">IIIT Sri City pilot · {d.dataNotice}</p>
        </div>
        <div className="flex gap-2">
          <div className="flex rounded-xl bg-white p-1 ring-1 ring-ink-200">
            {[7, 30, 90].map((n) => <button key={n} onClick={() => setDays(n)} className={`h-8 rounded-lg px-3 text-xs font-bold ${days === n ? 'bg-ink-900 text-white' : 'text-ink-500'}`}>{n}d</button>)}
          </div>
          <Button variant="outline" size="sm" className="h-10" onClick={() => setConfirmReset(true)}><RotateCcw className="h-4 w-4" />Reset demo</Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi icon={Users} label="Students" value={String(k.totalStudents)} />
        <Kpi icon={ShoppingBag} label="Total FoodPools" value={String(k.totalPools)} sub={`${k.cancelledPools} cancelled`} />
        <Kpi icon={Activity} label="Active FoodPools" value={String(k.activePools)} sub="open, locked or ordered" />
        <Kpi icon={CheckCircle2} label="Completed" value={String(k.completedPools)} sub={`${k.completionRate}% completion rate`} />
        <Kpi icon={IndianRupee} label="Group order value" value={rs(k.totalGroupOrderValue)} sub={`${k.totalOrders} orders`} />
        <Kpi icon={IndianRupee} label="Avg FoodPool order" value={rs(k.avgOrderValue)} />
        <Kpi icon={UsersRound} label="Avg participants" value={String(k.avgParticipants)} sub="per order" />
        <Kpi icon={PiggyBank} label="Estimated savings" value={rs(k.estimatedSavings)} sub={`incl. ${rs(k.simulatedDiscounts)} simulated offers`} />
      </div>

      <Card className="p-5">
        <SectionTitle title="FoodPool activity" subtitle="Pools created and completed per day" />
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={activity} margin={{ left: -20, right: 8, top: 8 }}>
              <defs>
                <linearGradient id="gc" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#fc8019" stopOpacity={0.35} /><stop offset="100%" stopColor="#fc8019" stopOpacity={0} /></linearGradient>
              </defs>
              <CartesianGrid stroke="#f0f0f3" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#93959f' }} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={24} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#93959f' }} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #e3e4e8', fontSize: 12 }} />
              <Area type="monotone" dataKey="created" name="Created" stroke="#fc8019" strokeWidth={2} fill="url(#gc)" />
              <Area type="monotone" dataKey="completed" name="Completed" stroke="#1c1c22" strokeWidth={2} fill="transparent" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2">
          <SectionTitle title="Most popular restaurants" subtitle="By FoodPool orders (all time)" />
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={top} layout="vertical" margin={{ left: 10, right: 16 }}>
                <CartesianGrid stroke="#f0f0f3" horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#93959f' }} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="name" width={130} tick={{ fontSize: 12, fill: '#3d3d47' }} axisLine={false} tickLine={false} />
                <Tooltip formatter={(v: number, n: string) => (n === 'GOV (₹)' ? `₹${v.toLocaleString('en-IN')}` : v)} contentStyle={{ borderRadius: 12, border: '1px solid #e3e4e8', fontSize: 12 }} />
                <Bar dataKey="orders" name="Orders" fill="#fc8019" radius={[0, 6, 6, 0]} barSize={16} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card className="p-5">
          <SectionTitle title="Pools by status" />
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={d.poolsByStatus} dataKey="count" nameKey="status" innerRadius={45} outerRadius={70} paddingAngle={2}>
                  {d.poolsByStatus.map((s) => <Cell key={s.status} fill={STATUS_COLORS[s.status] ?? '#ccc'} />)}
                </Pie>
                <Tooltip contentStyle={{ borderRadius: 12, fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 flex flex-wrap gap-2">{d.poolsByStatus.map((s) => <span key={s.status} className="inline-flex items-center gap-1 text-xs font-semibold capitalize"><span className="h-2.5 w-2.5 rounded-full" style={{ background: STATUS_COLORS[s.status] }} />{s.status} {s.count}</span>)}</div>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="overflow-hidden lg:col-span-2">
          <div className="p-5 pb-2"><SectionTitle title="Recent FoodPools" /></div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="bg-ink-50 text-left text-[11px] uppercase tracking-wider text-ink-500">
                <tr><th className="px-5 py-2">Pool</th><th className="px-3 py-2">Restaurant</th><th className="px-3 py-2">Location</th><th className="px-3 py-2 text-right">Members</th><th className="px-3 py-2 text-right">Value</th><th className="px-5 py-2">Status</th></tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {d.recentPools.map((p) => (
                  <tr key={p.id} className="hover:bg-ink-50/60">
                    <td className="px-5 py-2.5"><Link to={`/pools/${p.id}`} className="font-bold hover:text-brand-600">{p.name}</Link><p className="text-[11px] text-ink-400">by {p.organizer} · {dateShort(p.createdAt)}</p></td>
                    <td className="px-3 py-2.5">{p.restaurant}</td>
                    <td className="px-3 py-2.5 text-ink-500">{p.location}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{p.members}</td>
                    <td className="px-3 py-2.5 text-right font-semibold tabular-nums">{rs(p.value)}</td>
                    <td className="px-5 py-2.5"><PoolStatusBadge status={p.status as PoolStatus} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
        <div className="space-y-4">
          <Card className="p-5">
            <SectionTitle title="Demand by hostel" />
            <ul className="space-y-2 text-sm">
              {d.hostels.map((h) => {
                const max = Math.max(...d.hostels.map((x) => x.pools));
                return (
                  <li key={h.location}>
                    <div className="flex justify-between text-xs"><span className="font-semibold">{h.location}</span><span className="text-ink-500">{h.pools} pools</span></div>
                    <div className="mt-1 h-1.5 rounded-full bg-ink-100"><div className="h-1.5 rounded-full bg-brand-500" style={{ width: `${(h.pools / max) * 100}%` }} /></div>
                  </li>
                );
              })}
            </ul>
          </Card>
          <Card className="p-5">
            <SectionTitle title="Swiggy MCP integration" action={<Plug className="h-5 w-5 text-ink-400" />} />
            {swiggy.data ? (
              <div className="space-y-2 text-sm">
                <div className="flex flex-wrap gap-2"><Badge tone={swiggy.data.connected ? 'green' : 'neutral'}>{swiggy.data.connected ? 'Connected' : swiggy.data.configured ? 'Unreachable' : 'Mock adapter'}</Badge><Badge>{swiggy.data.endpoint}</Badge></div>
                <p className="text-xs text-ink-500">{swiggy.data.message}</p>
                <p className="text-xs text-ink-500">Read-only tools used when enabled: <b>{swiggy.data.usedTools.join(', ')}</b></p>
              </div>
            ) : <Skeleton className="h-16" />}
          </Card>
        </div>
      </div>

      <Dialog open={confirmReset} onOpenChange={setConfirmReset} title="Reset demo data?" description="Deletes every account, FoodPool and order created during the demo, then restores the seeded data. Other open sessions will need to log in again.">
        <div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setConfirmReset(false)}>Cancel</Button><Button variant="danger" loading={reset.isPending} onClick={() => reset.mutate()}>Reset demo</Button></div>
      </Dialog>
    </div>
  );
}
