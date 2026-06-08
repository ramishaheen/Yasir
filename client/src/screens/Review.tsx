import { useState } from 'react';
import { useApp } from '../lib/store';
import { Screen, Header } from '../components/Screen';
import { Button } from '../components/ui';
import { Lock } from '../components/icons';
import { api } from '../lib/api';
import { money, shortDate } from '../lib/format';
import type { Quote, Vendor, PaymentMethod } from '../lib/types';

const METHOD_LABEL: Record<PaymentMethod, string> = {
  SALARY_ACCOUNT: 'Salary account',
  DEBIT_CARD: 'Debit / Credit card',
};

export function Review() {
  const { params, nav, back, reset, refresh, toast } = useApp();
  const vendor = params.vendor as Vendor;
  const amount = params.amount as number;
  const tenor = params.tenor as number;
  const quote = params.quote as Quote;
  const method = (params.method as PaymentMethod) ?? 'SALARY_ACCOUNT';
  const [busy, setBusy] = useState(false);

  const confirm = async () => {
    setBusy(true);
    try {
      const created = await api.createTransaction(vendor.id, amount, tenor, method);
      const id = created.transaction.id;
      await api.confirmTransaction(id);
      await refresh();
      // Land on the confirmation screen with the Yaser hub behind it.
      reset('home');
      nav('result');
      nav('confirmation', { transactionId: id });
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not confirm transaction');
      setBusy(false);
    }
  };

  return (
    <Screen
      statusTone="dark"
      header={<Header title="Review & confirm" onBack={back} />}
      footer={
        <Button disabled={busy} onClick={confirm}>
          <span className="inline-flex items-center justify-center gap-2">
            {!busy && <Lock size={16} />}
            {busy ? 'Processing…' : 'Confirm transaction'}
          </span>
        </Button>
      }
    >
      <div className="px-5 pb-6">
        {/* Summary */}
        <div className="rounded-3xl bg-white p-5 shadow-card">
          <div className="flex items-center gap-3">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-cream text-2xl">{vendor?.emoji}</span>
            <div className="flex-1">
              <p className="text-sm font-extrabold text-brand-ink">{vendor?.name}</p>
              <p className="text-xs text-brand-ink/50">{vendor?.category}</p>
            </div>
            <p className="text-lg font-extrabold text-brand-ink">{money(amount)}</p>
          </div>

          <div className="mt-4 space-y-2 border-t border-black/5 pt-3 text-sm">
            <Line label="Plan" value={`${tenor} months`} />
            <Line label="Repayment method" value={METHOD_LABEL[method]} />
            <Line label="Monthly installment" value={money(quote.monthlyInstallment)} />
            <Line label="Profit / fees" value={money(quote.totalProfit)} />
            <Line label="Total payable" value={money(quote.totalPayable)} bold />
            <Line label="First payment" value={shortDate(quote.installments[0].dueDate)} />
            {quote.cashbackEarned > 0 && <Line label="Cashback earned" value={money(quote.cashbackEarned)} highlight />}
          </div>
        </div>

        {/* Breakdown */}
        <p className="mb-2 mt-5 text-sm font-extrabold text-brand-ink">Repayment breakdown</p>
        <div className="overflow-hidden rounded-2xl bg-white shadow-card">
          <div className="flex items-center justify-between bg-brand-cream px-4 py-2 text-[11px] font-bold uppercase tracking-wide text-brand-ink/45">
            <span>Installment</span>
            <span>Due date</span>
            <span>Amount</span>
          </div>
          {quote.installments.map((ins) => (
            <div key={ins.number} className="flex items-center justify-between border-t border-black/5 px-4 py-3 text-sm">
              <span className="flex items-center gap-2">
                <span className="grid h-6 w-6 place-items-center rounded-full bg-brand-cream text-[11px] font-bold text-brand-ink">
                  {ins.number}
                </span>
                <span className="text-brand-ink/60">of {tenor}</span>
              </span>
              <span className="text-brand-ink/70">{shortDate(ins.dueDate)}</span>
              <span className="font-bold text-brand-ink">{money(ins.amount)}</span>
            </div>
          ))}
        </div>

        <p className="mt-4 flex items-center justify-center gap-1.5 text-center text-[11px] text-brand-ink/45">
          <Lock size={12} /> Installments are auto-debited from your salary account on each due date.
        </p>
      </div>
    </Screen>
  );
}

function Line({ label, value, bold, highlight }: { label: string; value: string; bold?: boolean; highlight?: boolean }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-brand-ink/55">{label}</span>
      <span
        className={
          highlight
            ? 'font-extrabold text-emerald-600'
            : bold
              ? 'font-extrabold text-brand-ink'
              : 'font-semibold text-brand-ink'
        }
      >
        {value}
      </span>
    </div>
  );
}
