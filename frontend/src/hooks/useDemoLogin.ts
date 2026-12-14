import { useMutation } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { authService } from '@/services';
import { useSetSession } from './useAuth';

export function useDemoLogin(next?: string) {
  const setSession = useSetSession();
  const navigate = useNavigate();
  return useMutation({
    mutationFn: authService.demoLogin,
    onSuccess: ({ user }) => {
      setSession(user);
      toast.success(`Signed in as ${user.name}`);
      navigate(next ?? (user.role === 'admin' ? '/admin' : '/home'));
    },
    onError: (e: Error) => toast.error(e.message),
  });
}
