import { Link } from 'react-router-dom';
import { MapPin, Star, Users } from 'lucide-react';
import { AvatarStack, Card, Img, Progress } from './ui/primitives';
import { Countdown, PoolStatusBadge } from './PoolBits';
import { cn, rs } from '@/lib/utils';
import type { Pool } from '@/types';

export function PoolCard({ pool, highlight, reasons, className }: { pool: Pool; highlight?: string; reasons?: string[]; className?: string }) {
  const isOpen = pool.status === 'open' && !pool.deadlinePassed;
  return (
    <Link to={`/pools/${pool.id}`} className={cn('group block', className)}>
      <Card className="h-full overflow-hidden transition group-hover:-translate-y-0.5 group-hover:shadow-[var(--shadow-lift)]">
        <div className="relative h-28">
          <Img src={pool.restaurant.image} alt={pool.restaurant.name} className="h-full w-full" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
          <div className="absolute left-3 top-3"><PoolStatusBadge status={pool.status} deadlinePassed={pool.deadlinePassed} /></div>
          {pool.viewer?.isMember && <span className="absolute right-3 top-3 rounded-full bg-white/95 px-2 py-0.5 text-[11px] font-bold text-brand-600">{pool.viewer.isOrganizer ? 'Organizer' : 'Joined'}</span>}
          <div className="absolute bottom-2.5 left-3 right-3 text-white">
            <p className="truncate text-[15px] font-extrabold leading-tight">{pool.name}</p>
            <p className="flex items-center gap-1 truncate text-xs text-white/85">
              {pool.restaurant.name}
              {pool.restaurant.rating ? <><span>·</span><Star className="h-3 w-3 fill-current" />{pool.restaurant.rating}</> : null}
            </p>
          </div>
        </div>
        <div className="space-y-3 p-3.5">
          {highlight && <p className="rounded-lg bg-brand-50 px-2.5 py-1.5 text-xs font-semibold text-brand-700">{highlight}</p>}
          <div>
            <div className="mb-1.5 flex items-baseline justify-between text-xs">
              <span className="font-bold text-ink-900">{rs(pool.currentValue)} <span className="font-medium text-ink-400">of {rs(pool.targetValue)}</span></span>
              <span className="font-bold text-brand-600">{pool.progressPercent}%</span>
            </div>
            <Progress value={pool.progressPercent} />
          </div>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AvatarStack people={pool.members} max={4} size={24} />
              <span className="flex items-center gap-1 text-xs text-ink-500"><Users className="h-3.5 w-3.5" />{pool.memberCount}/{pool.maxMembers}</span>
            </div>
            {isOpen ? <Countdown deadline={pool.joinDeadline} /> : null}
          </div>
          <p className="flex items-center gap-1 text-xs text-ink-500"><MapPin className="h-3.5 w-3.5" />{pool.location}</p>
          {reasons && reasons.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {reasons.slice(0, 2).map((r) => <span key={r} className="rounded-md bg-ink-50 px-2 py-0.5 text-[10.5px] font-medium text-ink-500">{r}</span>)}
            </div>
          )}
        </div>
      </Card>
    </Link>
  );
}
