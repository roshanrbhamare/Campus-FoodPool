import { useEffect } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { poolService } from '@/services';
import { Button } from '@/components/ui/button';
import { EmptyState, Spinner } from '@/components/ui/primitives';

/** Resolves an invite code to its FoodPool, where the student can review and join. */
export default function JoinInvitePage() {
  const { code = '' } = useParams();
  const navigate = useNavigate();
  const q = useQuery({ queryKey: ['invite', code], queryFn: () => poolService.byInvite(code), retry: false });
  useEffect(() => {
    if (q.data) navigate(`/pools/${q.data.id}`, { replace: true });
  }, [q.data, navigate]);
  if (q.isError) return <EmptyState title="Invite not found" body={q.error.message} action={<Link to="/pools"><Button>Browse open FoodPools</Button></Link>} />;
  return <div className="flex h-64 flex-col items-center justify-center gap-2"><Spinner className="h-7 w-7" /><p className="text-sm text-ink-500">Opening FoodPool…</p></div>;
}
