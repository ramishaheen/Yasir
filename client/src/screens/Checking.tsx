import { useEffect, useRef, useState } from 'react';
import { useApp } from '../lib/store';
import { api } from '../lib/api';
import { StatusBar } from '../components/PhoneFrame';
import { Button, Spinner } from '../components/ui';
import { Check, Shield, X } from '../components/icons';

const STEPS = ['Verifying KYC details', 'Reviewing salary history', 'Querying CRIF credit profile', 'Calculating your limit'];

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(' ');

export function Checking() {
  const { refresh, reset, nav, back } = useApp();
  const [step, setStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const startRef = useRef(performance.now());
  const eligRef = useRef<unknown>(null);
  const doneRef = useRef(false);
  const ranRef = useRef(false);

  useEffect(() => {
    if (ranRef.current) return; // run the check exactly once
    ranRef.current = true;
    let alive = true;
    const stepTimer = window.setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 650);

    const finish = async () => {
      if (doneRef.current || !alive) return;
      doneRef.current = true;
      window.clearInterval(stepTimer);
      setStep(STEPS.length - 1);
      await refresh();
      const elig = eligRef.current as { decision: string } | null;
      reset('home');
      nav('result', elig ? { eligibility: elig } : undefined);
    };

    (async () => {
      try {
        const res = await api.check(true);
        if (!alive) return;
        eligRef.current = res.eligibility;
      } catch (e) {
        if (!alive) return;
        window.clearInterval(stepTimer);
        setError(e instanceof Error ? e.message : 'Eligibility check failed');
        return;
      }
      const elapsed = performance.now() - startRef.current;
      window.setTimeout(finish, Math.max(0, 2400 - elapsed));
    })();

    return () => {
      alive = false;
      window.clearInterval(stepTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="flex h-full flex-col bg-gradient-to-b from-brand-night to-brand-ink text-white">
      <StatusBar tone="light" />

      {error ? (
        <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
          <span className="mb-5 grid h-16 w-16 place-items-center rounded-full bg-red-500/20 text-red-400">
            <X size={32} />
          </span>
          <h1 className="text-xl font-extrabold">Something went wrong</h1>
          <p className="mt-2 text-sm text-white/60">{error}</p>
          <div className="mt-6 w-full">
            <Button variant="secondary" onClick={back}>
              Go back
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center px-8">
          <div className="relative mb-8 grid h-28 w-28 place-items-center">
            <span className="absolute inset-0 animate-ping rounded-full bg-brand-orange/20" />
            <span className="absolute inset-2 rounded-full bg-brand-orange/10" />
            <span className="grid h-20 w-20 place-items-center rounded-full bg-brand-orange text-white shadow-glow">
              <Shield size={34} />
            </span>
          </div>
          <h1 className="text-xl font-extrabold">Checking your eligibility</h1>
          <p className="mt-2 mb-8 text-sm text-white/60">Securely assessing your profile with CRIF</p>

          <div className="w-full max-w-xs space-y-3">
            {STEPS.map((label, i) => {
              const done = i < step;
              const active = i === step;
              return (
                <div key={label} className={cx('flex items-center gap-3 transition', i > step && 'opacity-35')}>
                  <span
                    className={cx(
                      'grid h-7 w-7 shrink-0 place-items-center rounded-full',
                      done ? 'bg-emerald-500 text-white' : active ? 'bg-white/10 text-white' : 'bg-white/10 text-white/40',
                    )}
                  >
                    {done ? <Check size={16} /> : active ? <Spinner className="h-4 w-4" /> : <span className="h-2 w-2 rounded-full bg-current" />}
                  </span>
                  <span className="text-sm font-medium text-white/90">{label}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
