import { Component, type ReactNode } from 'react';

/** Prevents a render error from blanking the whole app during a demo. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
        <p className="text-5xl">🥡</p>
        <h1 className="mt-3 text-xl font-extrabold">Something spilled</h1>
        <p className="mt-1 max-w-sm text-sm text-ink-500">{this.state.error.message}</p>
        <button className="mt-5 rounded-xl bg-brand-500 px-5 py-2.5 text-sm font-bold text-white" onClick={() => { this.setState({ error: null }); window.location.assign('/home'); }}>Reload app</button>
      </div>
    );
  }
}
