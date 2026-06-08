import { useEffect, useState } from 'react';
import { useApp } from '../lib/store';
import { Screen, Header } from '../components/Screen';
import { Button, Toggle, Badge } from '../components/ui';
import { Bell, Sliders, Clock, X, ArrowRight, Check, TrendingUp, Gift, Calendar } from '../components/icons';
import { api } from '../lib/api';
import { money, money0, dayMonth } from '../lib/format';
import type { Transaction } from '../lib/types';

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(' ');

type PrefKey = 'notifyPaymentCommitment' | 'notifySalaryIncrease' | 'notifyEarlySettlement';

export function Result() {
  const { me, params, nav, reset, refresh, toast, openDev } = useApp();
  const [txns, setTxns] = useState<Transaction[]>([]);
  const facility = me?.facility;
  const eligibility = params.eligibility as { decision: string; criteria: { label: string; passed: boolean; detail: string }[] } | undefined;

  useEffect(() => {
    api.transactions().then((r) => setTxns(r.transactions)).catch(() => {});
  }, [me]);

  const bell = (
    <button onClick={() => nav('notifications')} className="relative grid h-10 w-10 place-items-center rounded-full hover:bg-black/5">
      <Bell size={20} />
      {!!me?.unreadNotifications && <span className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full bg-brand-orange" />}
    </button>
  );

  // ---- DECLINED ----
  if (!facility && eligibility?.decision === 'DECLINED') {
    const failed = eligibility.criteria.filter((c) => !c.passed);
    return (
      <Screen statusTone="dark" header={<Header title="Yaser" onBack={() => reset('home')} />}>
        <div className="flex flex-col items-center px-6 pt-6 text-center">
          <span className="mb-4 grid h-16 w-16 place-items-center rounded-full bg-red-100 text-red-600">
            <X size={32} />
          </span>
          <h1 className="text-xl font-extrabold text-brand-ink">Not approved yet</h1>
          <p className="mt-2 text-sm text-brand-ink/60">You don't currently meet all the criteria for Yaser.</p>
          <div className="mt-5 w-full space-y-2 text-left">
            {failed.map((c) => (
              <div key={c.label} className="rounded-2xl bg-white p-4 shadow-card">
                <p className="text-sm font-bold text-brand-ink">{c.label}</p>
                <p className="text-xs text-brand-ink/55">{c.detail}</p>
              </div>
            ))}
          </div>
          <div className="mt-6 w-full">
            <Button variant="secondary" onClick={() => reset('home')}>
              Back to home
            </Button>
          </div>
        </div>
      </Screen>
    );
  }

  if (!facility) {
    return (
      <Screen statusTone="dark" header={<Header title="Yaser" onBack={() => reset('home')} />}>
        <div className="px-6 pt-10 text-center text-brand-ink/60">No facility found. Activate Yaser from the home screen.</div>
      </Screen>
    );
  }

  // ---- EXPIRED ----
  if (facility.status === 'EXPIRED') {
    return (
      <Screen
        statusTone="dark"
        header={<Header title="Yaser" onBack={() => reset('home')} right={bell} />}
        footer={<Button onClick={() => nav('eligibility')}>Reactivate Yaser</Button>}
      >
        <div className="flex flex-col items-center px-6 pt-6 text-center">
          <span className="mb-4 grid h-16 w-16 place-items-center rounded-full bg-orange-100 text-brand-orange">
            <Clock size={30} />
          </span>
          <h1 className="text-xl font-extrabold text-brand-ink">Your approval has expired</h1>
          <p className="mt-2 text-sm leading-relaxed text-brand-ink/60">
            Your approved limit wasn't used within {me?.inactivityDays ?? 30} days. To continue, please re-accept the Terms
            &amp; Conditions and complete a fresh eligibility check.
          </p>
        </div>
      </Screen>
    );
  }

  // ---- ACTIVE ----
  const used = facility.approvedLimit - facility.availableLimit;
  const usedPct = facility.approvedLimit > 0 ? Math.min(100, (used / facility.approvedLimit) * 100) : 0;
  const unused = used <= 0.001;
  const upcoming = me?.upcomingPayments ?? [];

  const setPref = async (key: PrefKey, val: boolean) => {
    try {
      await api.setNotificationPrefs({ [key]: val });
      await refresh();
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not update preference');
    }
  };

  const prefs: { key: PrefKey; label: string }[] = [
    { key: 'notifyPaymentCommitment', label: 'Payment commitments reduced' },
    { key: 'notifySalaryIncrease', label: 'Salary increase' },
    { key: 'notifyEarlySettlement', label: 'Early settlement' },
  ];

  return (
    <Screen
      statusTone="dark"
      header={<Header title="Yaser" onBack={() => reset('home')} right={bell} />}
      footer={
        <Button onClick={() => nav('stores')}>
          <span className="inline-flex items-center justify-center gap-2">
            Shop with Yaser <ArrowRight size={18} />
          </span>
        </Button>
      }
    >
      <div className="px-5 pb-6">
        {/* Limit card */}
        <div className="overflow-hidden rounded-3xl bg-gradient-to-br from-brand-ink to-brand-night p-5 text-white shadow-pop">
          <div className="flex items-center justify-between">
            <p className="text-xs text-white/55">Available to spend</p>
            <Badge tone="green">
              <span className="inline-flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Active
              </span>
            </Badge>
          </div>
          <p className="mt-1 text-4xl font-extrabold">{money0(facility.availableLimit)}</p>
          <p className="text-xs text-white/55">of {money0(facility.approvedLimit)} approved limit</p>

          <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/15">
            <div className="h-full rounded-full bg-brand-orange" style={{ width: `${usedPct}%` }} />
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] text-white/55">
            <span>{money(used)} used</span>
            <span>CRIF score {me?.user.crifScore ?? '—'}</span>
          </div>
        </div>

        {/* Cashback rewards */}
        <div className="mt-3 flex items-center gap-3 rounded-2xl bg-white p-4 shadow-card">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-100 text-emerald-700">
            <Gift size={20} />
          </span>
          <div className="flex-1">
            <p className="text-xs text-brand-ink/55">Yaser rewards</p>
            <p className="text-lg font-extrabold text-brand-ink">{money(me?.rewardsBalance ?? 0)}</p>
          </div>
          <span className="text-right text-[11px] font-semibold leading-tight text-emerald-700">
            1% cashback
            <br />
            every purchase
          </span>
        </div>

        {/* Payments due (especially useful with more than one plan) */}
        {upcoming.length > 0 && (
          <div className="mt-3 rounded-2xl bg-white p-4 shadow-card">
            <div className="mb-2 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Calendar size={16} className="text-brand-teal" />
                <p className="text-sm font-extrabold text-brand-ink">Payments due</p>
              </div>
              <span className="text-sm font-extrabold text-brand-ink">{money(me?.upcomingTotal ?? 0)}</span>
            </div>
            {upcoming.length > 1 && (
              <p className="mb-2 text-xs text-brand-ink/55">{upcoming.length} installments coming up across your plans</p>
            )}
            <div className="space-y-2">
              {upcoming.map((p) => (
                <div key={p.transactionId} className="flex items-center gap-3 rounded-xl bg-brand-cream p-2.5">
                  <span className="grid h-8 w-8 place-items-center rounded-lg bg-white text-base">{p.vendorEmoji}</span>
                  <span className="flex-1">
                    <span className="block text-sm font-bold text-brand-ink">{p.vendorName}</span>
                    <span className="block text-[11px] text-brand-ink/50">
                      Installment {p.number} of {p.tenorMonths} · due {dayMonth(p.dueDate)}
                    </span>
                  </span>
                  <span className="text-sm font-extrabold text-brand-ink">{money(p.amount)}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Inactivity reminder (only while unused) */}
        {unused && (
          <div className="mt-3 flex items-start gap-2 rounded-2xl bg-orange-50 p-3 text-brand-orange">
            <Clock size={16} className="mt-0.5 shrink-0" />
            <p className="text-xs leading-relaxed">
              Make your first purchase within <b>{facility.daysUntilExpiry} days</b> to keep your approval active.
            </p>
          </div>
        )}

        {/* Notification preferences */}
        <div className="mt-5 flex items-center gap-2">
          <TrendingUp size={16} className="text-brand-teal" />
          <p className="text-sm font-extrabold text-brand-ink">Notify me when my limit increases</p>
        </div>
        <div className="mt-2 rounded-2xl bg-white px-4 shadow-card">
          {prefs.map((p, i) => (
            <div key={p.key} className={cx('flex items-center gap-3 py-3.5', i > 0 && 'border-t border-black/5')}>
              <span className="flex-1 text-sm text-brand-ink">{p.label}</span>
              <Toggle checked={!!facility[p.key]} onChange={(v) => setPref(p.key, v)} />
            </div>
          ))}
        </div>

        {/* Recent activity */}
        {txns.length > 0 && (
          <>
            <p className="mb-2 mt-5 text-sm font-extrabold text-brand-ink">Recent activity</p>
            <div className="space-y-2">
              {txns.slice(0, 4).map((t) => (
                <button
                  key={t.id}
                  onClick={() => t.status === 'CONFIRMED' && nav('confirmation', { transactionId: t.id })}
                  className="flex w-full items-center gap-3 rounded-2xl bg-white p-3 text-left shadow-card"
                >
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-cream text-lg">{t.vendor?.emoji ?? '🛍️'}</span>
                  <span className="flex-1">
                    <span className="block text-sm font-bold text-brand-ink">{t.vendor?.name ?? 'Purchase'}</span>
                    <span className="block text-xs text-brand-ink/50">
                      {t.tenorMonths} months · {money(t.monthlyInstallment)}/mo
                    </span>
                  </span>
                  <span className="text-right">
                    <span className="block text-sm font-extrabold text-brand-ink">{money(t.amount)}</span>
                    <Badge tone={t.status === 'CONFIRMED' ? 'green' : 'neutral'}>
                      {t.status === 'CONFIRMED' ? <Check size={11} /> : null}
                      {t.status === 'CONFIRMED' ? 'Paid' : 'Pending'}
                    </Badge>
                  </span>
                </button>
              ))}
            </div>
          </>
        )}

        {/* Demo controls */}
        <button
          onClick={openDev}
          className="mt-5 flex w-full items-center gap-3 rounded-2xl border border-dashed border-[#cfd2da] bg-white/50 p-3 text-left"
        >
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-ink text-white">
            <Sliders size={18} />
          </span>
          <span className="flex-1">
            <span className="block text-sm font-bold text-brand-ink">Demo controls</span>
            <span className="block text-xs text-brand-ink/55">Trigger limit events &amp; 30-day expiry</span>
          </span>
          <ArrowRight size={16} className="text-brand-ink/40" />
        </button>
      </div>
    </Screen>
  );
}
