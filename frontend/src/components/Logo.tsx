import { Link } from 'react-router-dom';

export function Logo({ to = '/', light }: { to?: string; light?: boolean }) {
  return (
    <Link to={to} className="flex items-center gap-2" aria-label="Campus FoodPool home">
      <svg viewBox="0 0 64 64" className="h-8 w-8" aria-hidden>
        <rect width="64" height="64" rx="16" fill="#FC8019" />
        <circle cx="25" cy="34" r="12" fill="#fff" />
        <circle cx="39" cy="30" r="12" fill="#fff" fillOpacity=".75" />
        <circle cx="32" cy="34" r="4" fill="#FC8019" />
      </svg>
      <span className={`text-[17px] font-extrabold tracking-tight ${light ? 'text-white' : 'text-ink-900'}`}>
        Campus<span className="text-brand-500">FoodPool</span>
      </span>
    </Link>
  );
}
