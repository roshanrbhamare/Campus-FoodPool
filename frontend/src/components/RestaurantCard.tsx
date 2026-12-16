import { Link } from 'react-router-dom';
import { Clock, Leaf, Star } from 'lucide-react';
import { Card, Img } from './ui/primitives';
import { rs } from '@/lib/utils';
import type { RestaurantCard as R } from '@/types';

export function RestaurantCard({ r }: { r: R }) {
  return (
    <Link to={`/restaurants/${r.id}`} className="group block">
      <Card className="h-full overflow-hidden transition group-hover:-translate-y-0.5 group-hover:shadow-[var(--shadow-lift)]">
        <div className="relative h-36">
          <Img src={r.image} alt={r.name} className="h-full w-full transition duration-500 group-hover:scale-[1.03]" />
          {r.isPureVeg && <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-white/95 px-2 py-0.5 text-[11px] font-bold text-veg"><Leaf className="h-3 w-3" />Pure veg</span>}
          {r.isDemoData && <span className="absolute right-3 top-3 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-semibold text-white">Demo data</span>}
        </div>
        <div className="p-3.5">
          <div className="flex items-start justify-between gap-2">
            <p className="font-extrabold leading-tight text-ink-900">{r.name}</p>
            <span className="inline-flex shrink-0 items-center gap-0.5 rounded-md bg-veg px-1.5 py-0.5 text-[11px] font-bold text-white"><Star className="h-3 w-3 fill-current" />{r.rating}</span>
          </div>
          <p className="mt-0.5 truncate text-xs text-ink-500">{r.cuisines.join(' · ')}</p>
          <div className="mt-2 flex items-center gap-3 text-xs font-semibold text-ink-700">
            <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5 text-ink-400" />{r.deliveryEstimateMins} min</span>
            <span>{rs(r.costForTwo)} for two</span>
          </div>
        </div>
      </Card>
    </Link>
  );
}
