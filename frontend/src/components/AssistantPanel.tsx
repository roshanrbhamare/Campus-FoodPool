import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { Bot, Send, Sparkles, X } from 'lucide-react';
import { assistantService } from '@/services';
import { useUi } from '@/store/ui';
import { Button } from './ui/button';
import { Spinner } from './ui/primitives';
import { cn } from '@/lib/utils';

interface Msg {
  role: 'user' | 'bot';
  text: string;
  actions?: { label: string; href: string }[];
  mode?: 'llm' | 'rules';
}

const SUGGESTIONS = ['Which FoodPool should I join?', 'Cheapest option under ₹200?', 'How much will I contribute?', 'How much more does our group need?', 'Any good veg restaurants?'];

/** Renders **bold** segments safely without HTML injection. */
function RichText({ text }: { text: string }) {
  return (
    <>
      {text.split('\n').map((line, i) => (
        <p key={i} className={cn(i > 0 && 'mt-1.5')}>
          {line.split(/(\*\*[^*]+\*\*)/g).map((part, j) => (part.startsWith('**') ? <strong key={j}>{part.slice(2, -2)}</strong> : <span key={j}>{part}</span>))}
        </p>
      ))}
    </>
  );
}

export function AssistantPanel() {
  const { assistantOpen, assistantPoolId, closeAssistant } = useUi();
  const [msgs, setMsgs] = useState<Msg[]>([
    { role: 'bot', text: "Hi! I'm your FoodPool assistant. Ask me which pool to join, what fits your budget, or how much you'll pay." },
  ]);
  const [input, setInput] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  const ask = useMutation({
    mutationFn: (q: string) => assistantService.ask(q, assistantPoolId),
    onSuccess: (r) => setMsgs((m) => [...m, { role: 'bot', text: r.answer, actions: r.actions, mode: r.mode }]),
    onError: (e: Error) => setMsgs((m) => [...m, { role: 'bot', text: e.message }]),
  });

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [msgs, ask.isPending]);

  const send = (q: string) => {
    const text = q.trim();
    if (!text || ask.isPending) return;
    setMsgs((m) => [...m, { role: 'user', text }]);
    setInput('');
    ask.mutate(text);
  };
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    send(input);
  };

  if (!assistantOpen) return null;
  return (
    <div className="fixed inset-x-0 bottom-0 z-50 flex h-[78vh] flex-col rounded-t-3xl bg-white shadow-[var(--shadow-lift)] ring-1 ring-ink-200 sm:inset-auto sm:bottom-6 sm:right-6 sm:h-[560px] sm:w-[380px] sm:rounded-3xl">
      <div className="flex items-center justify-between rounded-t-3xl bg-gradient-to-r from-brand-500 to-brand-400 px-4 py-3 text-white">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20"><Sparkles className="h-4 w-4" /></span>
          <div>
            <p className="text-sm font-extrabold leading-tight">FoodPool Assistant</p>
            <p className="text-[11px] text-white/85">Answers from live FoodPool data</p>
          </div>
        </div>
        <button onClick={closeAssistant} className="rounded-full p-1.5 hover:bg-white/20" aria-label="Close assistant"><X className="h-5 w-5" /></button>
      </div>
      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {msgs.map((m, i) => (
          <div key={i} className={cn('flex gap-2', m.role === 'user' && 'justify-end')}>
            {m.role === 'bot' && <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-500"><Bot className="h-4 w-4" /></span>}
            <div className={cn('max-w-[85%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed', m.role === 'user' ? 'rounded-br-md bg-ink-900 text-white' : 'rounded-bl-md bg-ink-50 text-ink-900')}>
              <RichText text={m.text} />
              {m.actions && m.actions.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {m.actions.map((a) => (
                    <Link key={a.href + a.label} to={a.href} onClick={closeAssistant} className="rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-brand-600 ring-1 ring-brand-200 hover:bg-brand-50">{a.label}</Link>
                  ))}
                </div>
              )}
              {m.mode && <p className="mt-1.5 text-[10px] text-ink-400">{m.mode === 'llm' ? 'AI answer grounded in app data' : 'Rule-based answer (no AI key configured)'}</p>}
            </div>
          </div>
        ))}
        {ask.isPending && <div className="flex items-center gap-2 pl-9 text-xs text-ink-500"><Spinner className="h-4 w-4" />Thinking…</div>}
        <div ref={endRef} />
      </div>
      <div className="flex gap-1.5 overflow-x-auto px-4 pb-2 scrollbar-none">
        {SUGGESTIONS.map((s) => (
          <button key={s} onClick={() => send(s)} className="shrink-0 rounded-full border border-ink-200 px-3 py-1 text-[11.5px] font-semibold text-ink-700 hover:border-brand-300 hover:text-brand-600">{s}</button>
        ))}
      </div>
      <form onSubmit={onSubmit} className="flex gap-2 border-t border-ink-100 p-3">
        <input value={input} onChange={(e) => setInput(e.target.value)} maxLength={500} placeholder="Ask about pools, budget, savings…" className="h-10 flex-1 rounded-xl bg-ink-50 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/30" aria-label="Ask the assistant" />
        <Button type="submit" size="icon" className="h-10 w-10" disabled={!input.trim()} loading={ask.isPending} aria-label="Send">{!ask.isPending && <Send className="h-4 w-4" />}</Button>
      </form>
    </div>
  );
}
