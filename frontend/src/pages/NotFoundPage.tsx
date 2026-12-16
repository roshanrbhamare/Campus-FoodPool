import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
      <p className="text-6xl">🍽️</p>
      <h1 className="mt-4 text-2xl font-extrabold">This plate is empty</h1>
      <p className="mt-1 text-sm text-ink-500">The page you're looking for doesn't exist.</p>
      <Link to="/home" className="mt-6"><Button>Back to home</Button></Link>
    </div>
  );
}
