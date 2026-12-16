import { Clock, Lock, CheckCircle2, XCircle, ShoppingBag, Flame, Gift } from 'lucide-react';
import { Badge } from './ui/primitives';
import { useNow } from '@/hooks/useNow';
import { cn, rs, timeLeft } from '@/lib/utils';
import type { Milestone, PoolStatus } from '@/types';

export function PoolStatusBadge({ status, deadlinePassed }: { status: PoolStatus; deadlinePassed?: boolean }) {
  if (status === 'open' && !deadlinePassed) return <Badge tone="green"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />Open</Badge>;
  if (status === 'open' || status === 'locked') return <Badge tone="amber"><Lock className="h-3 w-3" />Joining closed</Badge>;
  if (status === 'ordered') return <Badge tone="blue"><ShoppingBag className="h-3 w-3" />Ordered</Badge>;
  if (status === 'completed') return <Badge tone="neutral"><CheckCircle2 className="h-3 w-3" />Completed</Badge>;
  return <Badge tone="red"><XCircle className="h-3 w-3" />Cancelled</Badge>;
}

export function Countdown({ deadline, className }: { deadline: string; className?: string }) {
  const now = useNow(1000);
  const t = timeLeft(deadline, now);
  return (
    <span className={cn('inline-flex items-center gap-1 text-xs font-semibold', t.expired ? 'text-ink-400' : t.urgent ? 'text-red-600' : 'text-ink-700', className)}>
      {t.urgent && !t.expired ? <Flame className="h-3.5 w-3.5" /> : <Clock className="h-3.5 w-3.5" />}
      {t.label}
    </span>
  );
}

/** Progress bar with milestone ticks. Milestones are simulated demo promotions. */
export function MilestoneTrack({ value, target, milestones, compact }: { value: number; target: number; milestones: Milestone[]; compact?: boolean }) {
  const max = Math.max(target, ...milestones.map((m) => m.threshold), value) * 1.05;
  const pct = (v: number) => Math.min(100, (v / max) * 100);
  return (
    <div className={cn('relative', compact ? 'pt-1' : 'pt-6 pb-5')}>
      <div className="relative h-2.5 w-full rounded-full bg-ink-100">
        <div className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-brand-400 to-brand-500 transition-[width] duration-700 ease-out" style={{ width: `${pct(value)}%` }} />
        {!compact && (
          <div className="absolute -top-1 h-4.5 w-0.5 bg-ink-900" style={{ left: `${pct(target)}%` }} title={`Target ${rs(target)}`}>
            <span className="absolute -top-5 -translate-x-1/2 whitespace-nowrap rounded bg-ink-900 px-1.5 py-0.5 text-[10px] font-bold text-white">Target</span>
          </div>
        )}
        {milestones.map((m) => {
          const reached = value >= m.threshold;
          return (
            <div key={m.threshold} className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2" style={{ left: `${pct(m.threshold)}%` }}>
              <span className={cn('flex h-5 w-5 items-center justify-center rounded-full border-2 transition', reached ? 'border-brand-500 bg-brand-500 text-white' : 'border-ink-200 bg-white text-ink-400', compact && 'h-3.5 w-3.5')}>
                {!compact && <Gift className="h-2.5 w-2.5" />}
              </span>
              {!compact && (
                <span className={cn('absolute top-6 left-1/2 -translate-x-1/2 whitespace-nowrap text-[10px] font-bold', reached ? 'text-brand-600' : 'text-ink-400')}>
                  <span className="hidden sm:inline">{rs(m.threshold)} · </span>{m.percentOff}%
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
