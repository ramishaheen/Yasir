import { useEffect } from 'react';
import { useApp } from '../lib/store';
import { StatusBar } from '../components/PhoneFrame';
import { LogoBadge } from '../components/Logo';
import { Spinner } from '../components/ui';

export function Splash() {
  const { nav } = useApp();

  useEffect(() => {
    const t = window.setTimeout(() => nav('onboarding'), 1800);
    return () => window.clearTimeout(t);
  }, [nav]);

  return (
    <div className="flex h-full flex-col bg-gradient-to-b from-brand-night to-brand-ink text-white">
      <StatusBar tone="light" />
      <div className="flex flex-1 flex-col items-center justify-center gap-6 px-8">
        <div className="animate-scale-in">
          <LogoBadge height={46} />
        </div>
        <p className="animate-fade-up text-center text-sm text-white/70">Buy Now. Pay Later. Live Easier.</p>
        <div className="mt-2 flex gap-3 text-2xl opacity-80">
          <span className="animate-fade-up">🛍️</span>
          <span className="animate-fade-up">💳</span>
          <span className="animate-fade-up">🗓️</span>
          <span className="animate-fade-up">✅</span>
        </div>
      </div>
      <div className="flex items-center justify-center gap-2 pb-12 text-white/50">
        <Spinner className="h-4 w-4" />
        <span className="text-xs">Loading…</span>
      </div>
    </div>
  );
}
