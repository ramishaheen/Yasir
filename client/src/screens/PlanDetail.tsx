import { useEffect, useState } from 'react';
import { useApp } from '../lib/store';
import { Screen, Header } from '../components/Screen';
import { Button, Spinner } from '../components/ui';
import { Check } from '../components/icons';
import { api } from '../lib/api';
import { money, shortDate } from '../lib/format';
import type { Transaction } from '../lib/types';

export function PlanDetail() {
  const { params, back, refresh, toast } = useApp();
  const id = params.transactionId as string;
  const [tx, setTx] = useState<Transaction | null>(null);
  const [busy, setBusy] = useState(false);

  const load = () => api.transaction(id).then((r) => setTx(r.transaction)).catch(() => {});
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (!tx) {
    return (
      <Screen statusTone="dark" header={<Header title="Plan details" onBack={back} />}>
        <div className="grid h-full place-items-center text-brand-orange">
          <Spinner className="h-7 w-7" />
        </div>
      </Screen>
    );
  }

  const ins = tx.installments ?? [];
  const paidList = ins.filter((i) => i.status === 'PAID');
  const paidPrincipal = paidList.reduce((s, i) => s + i.principal, 0);
  const paidAmount = paidList.reduce((s, i) => s + i.amount, 0);
  const remaining = tx.totalPayable - paidAmount;
  const next = ins.find((i) => i.status === 'DUE');
  const pct = tx.totalPayable > 0 ? Math.round((paidAmount / tx.totalPayable) * 100) : 0;

  const payNow = async () => {
    if (!next) return;
    setBusy(true);
    try {
      await api.payNext(tx.id);
      await load();
      await refresh();
      toast('Payment successful');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Payment failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen
      statusTone="dark"
      header={<Header title={tx.vendor?.name ?? 'Plan'} onBack={back} />}
      footer={
        next ? (
          <Button disabled={busy} onClick={payNow}>
            {busy ? 'Processing…' : `Pay ${money(next.amount)} now`}
          </Button>
        ) : (
          <Button variant="secondary" disabled>
            Plan fully paid
          </Button>
        )
      }
    >
      <div className="px-5 pb-6">
        <div className="rounded-3xl bg-white p-5 shadow-card">
          <div className="flex justify-between text-sm">
            <span className="text-brand-ink/55">Total</span>
            <span className="font-extrabold text-brand-ink">{money(tx.totalPayable)}</span>
          </div>
          <div className="mt-1 flex justify-between text-sm">
            <span className="text-brand-ink/55">Paid</span>
            <span className="font-bold text-emerald-600">{money(paidAmount)}</span>
          </div>
          <div className="mt-1 flex justify-between text-sm">
            <span className="text-brand-ink/55">Remaining</span>
            <span className="font-bold text-brand-ink">{money(remaining)}</span>
          </div>

          <div className="mt-4 h-2 overflow-hidden rounded-full bg-black/5">
            <div className="h-full rounded-full bg-brand-orange" style={{ width: `${pct}%` }} />
          </div>
          <p className="mt-1.5 text-right text-[11px] font-bold text-brand-ink/45">{pct}% paid</p>
          <p className="mt-1 text-[11px] text-brand-ink/45">Principal repaid {money(paidPrincipal)} — restored to your limit</p>
        </div>

        {next && (
          <div className="mt-4 flex items-center justify-between rounded-2xl bg-orange-50 p-4">
            <div>
              <p className="text-xs text-brand-orange/80">Next payment</p>
              <p className="text-lg font-extrabold text-brand-ink">{money(next.amount)}</p>
            </div>
            <p className="text-sm font-semibold text-brand-ink/60">due {shortDate(next.dueDate)}</p>
          </div>
        )}

        <p className="mb-2 mt-5 text-sm font-extrabold text-brand-ink">Payment history</p>
        <div className="overflow-hidden rounded-2xl bg-white shadow-card">
          {ins.map((i) => (
            <div key={i.number} className="flex items-center justify-between border-b border-black/5 px-4 py-3 text-sm last:border-0">
              <span className="flex items-center gap-2">
                <span
                  className={
                    'grid h-6 w-6 place-items-center rounded-full text-[11px] font-bold ' +
                    (i.status === 'PAID' ? 'bg-emerald-500 text-white' : 'bg-brand-cream text-brand-ink')
                  }
                >
                  {i.status === 'PAID' ? <Check size={13} /> : i.number}
                </span>
                <span className="text-brand-ink/70">{shortDate(i.dueDate)}</span>
              </span>
              <span className="flex items-center gap-2">
                <span className="font-bold text-brand-ink">{money(i.amount)}</span>
                <span className={'text-[11px] font-semibold ' + (i.status === 'PAID' ? 'text-emerald-600' : 'text-brand-ink/40')}>
                  {i.status === 'PAID' ? 'Paid' : 'Upcoming'}
                </span>
              </span>
            </div>
          ))}
        </div>
      </div>
    </Screen>
  );
}
