import { Link, Navigate } from 'react-router-dom';
import { ArrowRight, BadgePercent, Bell, Calculator, ShieldCheck, ShoppingBasket, Sparkles, Users } from 'lucide-react';
import { Logo } from '@/components/Logo';
import { Button } from '@/components/ui/button';
import { Card, Img } from '@/components/ui/primitives';
import { useAuth } from '@/hooks/useAuth';
import { useDemoLogin } from '@/hooks/useDemoLogin';

const HERO = 'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=1200&q=70';

const STEPS = [
  { icon: Users, title: 'Start or join a pool', body: 'Pick a restaurant, set a target and deadline, share the invite link with your block.' },
  { icon: ShoppingBasket, title: 'Everyone adds their own food', body: 'One shared cart. Each person picks, edits and pays only for their own items.' },
  { icon: BadgePercent, title: 'Unlock group offers', body: 'Watch the progress bar fill up. The optimizer tells you exactly what unlocks the next tier.' },
  { icon: Bell, title: 'One order, one pickup', body: 'The organizer checks out once. Track the order and collect at the hostel gate.' },
];

export default function LandingPage() {
  const { user } = useAuth();
  const demo = useDemoLogin();
  if (user) return <Navigate to={user.role === 'admin' ? '/admin' : '/home'} replace />;

  return (
    <div className="min-h-screen bg-white">
      <header className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <Logo />
        <div className="flex items-center gap-2">
          <Link to="/login"><Button variant="ghost" size="sm">Log in</Button></Link>
          <Link to="/register"><Button size="sm">Sign up</Button></Link>
        </div>
      </header>

      <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 pb-14 pt-6 md:grid-cols-2 md:pt-14">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-700"><Sparkles className="h-3.5 w-3.5" />Built for Swiggy Food for Thought 2.0</span>
          <h1 className="mt-4 text-4xl font-extrabold leading-[1.08] tracking-tight text-ink-900 md:text-5xl">
            Your hostel is already ordering.<br /><span className="text-brand-500">Order together.</span>
          </h1>
          <p className="mt-4 max-w-lg text-[15px] leading-relaxed text-ink-500">
            Campus FoodPool turns the WhatsApp "who wants pizza?" thread into one shared cart. Everyone adds their own food, sees exactly what they owe, and the group can unlock better offers together.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Button size="lg" onClick={() => demo.mutate('student')} loading={demo.isPending && demo.variables === 'student'}>
              Try the live demo <ArrowRight className="h-4 w-4" />
            </Button>
            <Link to="/register"><Button size="lg" variant="outline">Create an account</Button></Link>
          </div>
          <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-500">
            <button className="font-semibold underline-offset-2 hover:text-brand-600 hover:underline" onClick={() => demo.mutate('organizer')}>Demo as organizer</button>
            <button className="font-semibold underline-offset-2 hover:text-brand-600 hover:underline" onClick={() => demo.mutate('admin')}>Demo as ops admin</button>
          </div>
        </div>
        <div className="relative">
          <Img src={HERO} alt="Pizza shared by friends" className="aspect-[4/3] w-full rounded-3xl" />
          <Card className="absolute -bottom-6 left-4 right-4 p-4 sm:left-auto sm:right-[-12px] sm:w-72">
            <p className="text-xs font-bold text-ink-500">Friday Night Feast · Hostel Block A</p>
            <div className="mt-2 flex items-baseline justify-between"><span className="text-lg font-extrabold">₹850 <span className="text-sm font-medium text-ink-400">of ₹1,000</span></span><span className="text-xs font-bold text-brand-600">85%</span></div>
            <div className="mt-2 h-2 rounded-full bg-ink-100"><div className="h-2 w-[85%] rounded-full bg-brand-500" /></div>
            <p className="mt-2 text-xs font-semibold text-brand-700">Add ₹150 more to unlock the next group offer</p>
            <p className="mt-1 text-[10px] text-ink-400">Illustration. Offers in this prototype are simulated.</p>
          </Card>
        </div>
      </section>

      <section className="bg-ink-50 py-14">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="text-2xl font-extrabold tracking-tight">How it works</h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s, i) => (
              <Card key={s.title} className="p-5">
                <div className="flex items-center gap-2"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-500 text-white"><s.icon className="h-5 w-5" /></span><span className="text-xs font-bold text-ink-400">Step {i + 1}</span></div>
                <p className="mt-3 font-extrabold">{s.title}</p>
                <p className="mt-1 text-sm text-ink-500">{s.body}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-4 px-4 py-14 md:grid-cols-3">
        {[
          { icon: Calculator, t: 'Fair, transparent splits', b: 'You pay for your food. Fees and discounts are shared in proportion to what you ordered, never split equally.' },
          { icon: Sparkles, t: 'Smart matching', b: 'See pools from your own block first, ranked by cuisine, deadline and how close they are to the target.' },
          { icon: ShieldCheck, t: 'Honest prototype', b: 'Payments, order placement and tracking are simulated. Restaurant data and offers are demo data.' },
        ].map((f) => (
          <div key={f.t} className="rounded-2xl border border-ink-200 p-5">
            <f.icon className="h-6 w-6 text-brand-500" />
            <p className="mt-3 font-extrabold">{f.t}</p>
            <p className="mt-1 text-sm text-ink-500">{f.b}</p>
          </div>
        ))}
      </section>
      <footer className="border-t border-ink-200 py-6 text-center text-xs text-ink-400">Campus FoodPool · a student prototype · not affiliated with or endorsed by Swiggy</footer>
    </div>
  );
}
