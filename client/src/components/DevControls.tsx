import { useState } from 'react';
import { useApp } from '../lib/store';
import { api } from '../lib/api';
import type { LimitEventType } from '../lib/types';
import { Sliders, X, TrendingUp, Clock, Receipt } from './icons';
import { Spinner } from './ui';

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(' ');

export function DevControls({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { me, refresh, toast } = useApp();
  const [busy, setBusy] = useState<string | null>(null);
  const active = me?.facility?.status === 'ACTIVE';

  const run = async (key: string, fn: () => Promise<unknown>, msg: string) => {
    setBusy(key);
    try {
      await fn();
      await refresh();
      toast(msg);
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Action failed');
    } finally {
      setBusy(null);
    }
  };

  const events: { key: LimitEventType; label: string; desc: string }[] = [
    { key: 'SALARY_INCREASE', label: 'Salary increase', desc: 'New higher salary → limit recomputed' },
    { key: 'PAYMENT_COMMITMENT_REDUCED', label: 'Commitment reduced', desc: 'An existing obligation drops off' },
    { key: 'EARLY_SETTLEMENT', label: 'Early settlement', desc: 'Settle a plan early, free up limit' },
  ];

  if (!open) return null;

  return (
    <div className="absolute inset-0 z-50">
      <div className="absolute inset-0 animate-fade-up bg-black/40" onClick={onClose} />
      <div className="absolute inset-x-0 bottom-0 animate-fade-up rounded-t-3xl bg-white p-5 pb-9 shadow-pop">
        <div className="mb-1 flex items-center gap-2">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-ink text-white">
            <Sliders size={18} />
          </span>
          <div className="flex-1">
            <h3 className="text-base font-extrabold text-brand-ink">Demo controls</h3>
          </div>
          <button onClick={onClose} aria-label="Close" className="grid h-9 w-9 place-items-center rounded-full hover:bg-black/5">
            <X size={18} />
          </button>
        </div>
        <p className="mb-4 text-[13px] leading-relaxed text-brand-ink/60">
          Trigger real backend events that would normally come from the bank's systems or the 30-day inactivity timer.
        </p>

        <p className="mb-2 text-xs font-bold uppercase tracking-wide text-brand-ink/40">Limit-increase triggers</p>
        <div className="space-y-2">
          {events.map((ev) => (
            <button
              key={ev.key}
              disabled={!active || busy !== null}
              onClick={() => run(ev.key, () => api.limitEvent(ev.key), 'Limit recalculated')}
              className="flex w-full items-center gap-3 rounded-2xl border border-[#eceef2] p-3 text-left transition hover:border-brand-orange disabled:opacity-40"
            >
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-100 text-emerald-700">
                <TrendingUp size={18} />
              </span>
              <span className="flex-1">
                <span className="block text-sm font-bold text-brand-ink">{ev.label}</span>
                <span className="block text-xs text-brand-ink/55">{ev.desc}</span>
              </span>
              {busy === ev.key && <Spinner className="h-4 w-4 text-brand-orange" />}
            </button>
          ))}
        </div>

        <p className="mb-2 mt-4 text-xs font-bold uppercase tracking-wide text-brand-ink/40">Inactivity</p>
        <button
          disabled={!active || busy !== null}
          onClick={() => run('expire', () => api.expireFacility(), 'Facility expired after 30 days')}
          className="flex w-full items-center gap-3 rounded-2xl border border-[#eceef2] p-3 text-left transition hover:border-brand-orange disabled:opacity-40"
        >
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-orange-100 text-brand-orange">
            <Clock size={18} />
          </span>
          <span className="flex-1">
            <span className="block text-sm font-bold text-brand-ink">Simulate 30-day inactivity</span>
            <span className="block text-xs text-brand-ink/55">Expire an unused approval → re-check required</span>
          </span>
          {busy === 'expire' && <Spinner className="h-4 w-4 text-brand-orange" />}
        </button>

        <div className="my-4 h-px bg-[#eceef2]" />
        <button
          disabled={busy !== null}
          onClick={() => run('reset', () => api.resetDemo(), 'Demo data reset')}
          className="flex w-full items-center gap-3 rounded-2xl bg-brand-cream p-3 text-left transition hover:bg-black/5 disabled:opacity-40"
        >
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-black/5 text-brand-ink">
            <Receipt size={18} />
          </span>
          <span className="flex-1 text-sm font-bold text-brand-ink">Reset demo data</span>
          {busy === 'reset' && <Spinner className="h-4 w-4 text-brand-ink" />}
        </button>
      </div>
    </div>
  );
}
