import { Check, Copy, MessageCircle, Share2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from './ui/button';

export function inviteUrl(code: string) {
  return `${window.location.origin}/join/${code}`;
}

export function InviteShare({ code, poolName }: { code: string; poolName: string }) {
  const [copied, setCopied] = useState(false);
  const url = inviteUrl(code);
  const text = `Join my FoodPool "${poolName}" on Campus FoodPool: ${url}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast.success('Invite link copied');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Could not copy. Select the link and copy it manually.');
    }
  };
  const share = async () => {
    if (navigator.share) await navigator.share({ title: poolName, text, url }).catch(() => undefined);
    else copy();
  };
  return (
    <div className="space-y-3">
      <div className="rounded-2xl bg-ink-50 p-3">
        <p className="text-[11px] font-bold uppercase tracking-wider text-ink-400">Invite code</p>
        <p className="font-mono text-2xl font-extrabold tracking-[0.2em] text-ink-900">{code}</p>
        <p className="mt-1 break-all text-xs text-ink-500">{url}</p>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <Button variant="outline" onClick={copy}>{copied ? <Check className="h-4 w-4 text-veg" /> : <Copy className="h-4 w-4" />}Copy</Button>
        <a href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer" className="contents">
          <Button variant="outline" type="button"><MessageCircle className="h-4 w-4" />WhatsApp</Button>
        </a>
        <Button variant="outline" onClick={share}><Share2 className="h-4 w-4" />Share</Button>
      </div>
    </div>
  );
}
