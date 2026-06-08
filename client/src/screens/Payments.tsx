import { useEffect, useState } from 'react';
import { useApp } from '../lib/store';
import { Screen, Header } from '../components/Screen';
import { Calendar, Check } from '../components/icons';
import { api } from '../lib/api';
import { money, dayMonth } from '../lib/format';
import type { Transaction } from '../lib/types';

export function Payments() {
  const { nav } = useApp();
  const [txns, setTxns] = useState<Transaction[]>([]);

  useEffect(() => {
    api.transactions().then((r) => setTxns(r.transactions)).catch(() => {});
  }, []);

  const meta = txns
    .filter((t) => t.status === 'CONFIRMED')
    .map((t) => {
      const ins = t.installments ?? [];
      const total = ins.length || t.tenorMonths;
      const paid = ins.filter((i) => i.status === 'PAID').length;
      const next = ins.find((i) => i.status === 'DUE');
      return { t, total, paid, remaining: total - paid, next };
    });
  const active = meta.filter((x) => x.remaining > 0);
  const completed = meta.filter((x) => x.remaining === 0);

  const Card = ({ x }: { x: (typeof meta)[number] }) => (
    <button
      onClick={() => nav('planDetail', { transactionId: x.t.id })}
      className="flex w-full items-center gap-3 rounded-2xl bg-white p-4 text-left shadow-card"
    >
      <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-cream text-xl">{x.t.vendor?.emoji ?? '🛍️'}</span>
      <span className="flex-1">
        <span className="block text-sm font-extrabold text-brand-ink">{x.t.vendor?.name ?? 'Purchase'}</span>
        {x.remaining > 0 ? (
          <span className="block text-xs text-brand-ink/55">
            {money(x.t.monthlyInstallment)}/mo · {x.remaining} of {x.total} left
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600">
            <Check size={12} /> Paid in full
          </span>
        )}
        {x.next && <span className="block text-[11px] text-brand-ink/40">Next: {dayMonth(x.next.dueDate)}</span>}
      </span>
      <span className="text-right text-sm font-extrabold text-brand-ink">{money(x.t.amount)}</span>
    </button>
  );

  return (
    <Screen statusTone="dark" header={<Header title="My installments" />}>
      <div className="px-5 pb-24">
        {meta.length === 0 && (
          <div className="flex flex-col items-center pt-20 text-center text-brand-ink/40">
            <Calendar size={40} />
            <p className="mt-3 text-sm">No installment plans yet</p>
            <button onClick={() => nav('stores')} className="mt-3 text-sm font-bold text-brand-orange">
              Start shopping
            </button>
          </div>
        )}

        {active.length > 0 && (
          <>
            <p className="mb-2 text-sm font-extrabold text-brand-ink">Active</p>
            <div className="space-y-2">{active.map((x) => <Card key={x.t.id} x={x} />)}</div>
          </>
        )}

        {completed.length > 0 && (
          <>
            <p className="mb-2 mt-5 text-sm font-extrabold text-brand-ink">Completed</p>
            <div className="space-y-2">{completed.map((x) => <Card key={x.t.id} x={x} />)}</div>
          </>
        )}
      </div>
    </Screen>
  );
}
