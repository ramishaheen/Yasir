import { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { useApp } from '../lib/store';
import { Screen, Header } from '../components/Screen';
import { Button, Spinner } from '../components/ui';
import { Check, ChevronRight, Gift } from '../components/icons';
import { api } from '../lib/api';
import { money, shortDate } from '../lib/format';
import type { Transaction, PaymentMethod } from '../lib/types';

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(' ');

const METHOD_LABEL: Record<PaymentMethod, string> = {
  SALARY_ACCOUNT: 'salary account',
  DEBIT_CARD: 'debit / credit card',
};

export function Confirmation() {
  const { params, back, reset, nav } = useApp();
  const id = params.transactionId as string;
  const [tx, setTx] = useState<Transaction | null>(null);
  const [showSchedule, setShowSchedule] = useState(false);

  useEffect(() => {
    api.transaction(id).then((r) => setTx(r.transaction)).catch(() => {});
  }, [id]);

  const done = () => {
    reset('home');
    nav('result');
  };

  if (!tx) {
    return (
      <Screen statusTone="dark" header={<Header title="Payment Confirmation" onBack={back} />}>
        <div className="grid h-full place-items-center text-brand-orange">
          <Spinner className="h-7 w-7" />
        </div>
      </Screen>
    );
  }

  return (
    <Screen
      statusTone="dark"
      header={<Header title="Payment Confirmation" onBack={back} />}
      footer={<Button onClick={done}>Done</Button>}
    >
      <div className="px-5 pb-6">
        {/* Success */}
        <div className="flex flex-col items-center pt-2 text-center">
          <span className="mb-3 grid h-16 w-16 animate-pop-check place-items-center rounded-full bg-emerald-500 text-white shadow-glow">
            <Check size={34} />
          </span>
          <h1 className="text-xl font-extrabold text-brand-ink">Payment confirmed</h1>
          <p className="mt-1 text-sm text-brand-ink/55">
            {money(tx.amount)} at {tx.vendor?.name}
          </p>
        </div>

        {/* QR */}
        <div className="mt-5 flex flex-col items-center rounded-3xl bg-white p-6 shadow-card">
          <div className="rounded-2xl border border-[#eceef2] bg-white p-3">
            <QRCodeSVG value={tx.qrPayload} size={172} level="M" fgColor="#282D3C" bgColor="#FFFFFF" />
          </div>
          <p className="mt-4 text-xs font-semibold text-brand-ink/50">Show this QR at checkout</p>
          <p className="mt-1 font-mono text-sm font-bold tracking-tight text-brand-ink">{tx.reference}</p>
        </div>

        {/* Key facts */}
        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          <Fact label="Plan" value={`${tx.tenorMonths} mo`} />
          <Fact label="Monthly" value={money(tx.monthlyInstallment)} />
          <Fact label="Total" value={money(tx.totalPayable)} />
        </div>

        {/* Cashback reward */}
        {tx.cashbackEarned > 0 && (
          <div className="mt-3 flex items-center gap-3 rounded-2xl bg-emerald-50 p-4 text-emerald-700">
            <Gift size={20} className="shrink-0" />
            <div className="flex-1">
              <p className="text-sm font-extrabold">{money(tx.cashbackEarned)} cashback earned</p>
              <p className="text-xs text-emerald-700/70">Added to your Yaser rewards balance</p>
            </div>
          </div>
        )}

        {/* Installments toggle */}
        <button
          onClick={() => setShowSchedule((v) => !v)}
          className="mt-4 flex w-full items-center justify-between rounded-2xl bg-white p-4 text-left shadow-card"
        >
          <span className="text-sm font-bold text-brand-ink">View installment schedule</span>
          <ChevronRight size={18} className={cx('text-brand-ink/40 transition', showSchedule && 'rotate-90')} />
        </button>
        {showSchedule && tx.installments && (
          <div className="mt-2 overflow-hidden rounded-2xl bg-white shadow-card">
            {tx.installments.map((ins) => (
              <div key={ins.number} className="flex items-center justify-between border-b border-black/5 px-4 py-3 text-sm last:border-0">
                <span className="flex items-center gap-2 text-brand-ink/70">
                  <span className="grid h-6 w-6 place-items-center rounded-full bg-brand-cream text-[11px] font-bold text-brand-ink">
                    {ins.number}
                  </span>
                  {shortDate(ins.dueDate)}
                </span>
                <span className="font-bold text-brand-ink">{money(ins.amount)}</span>
              </div>
            ))}
          </div>
        )}

        <p className="mt-4 text-center text-[11px] text-brand-ink/45">
          Repayment via {METHOD_LABEL[tx.paymentMethod]} · Confirmed{' '}
          {tx.confirmedAt ? shortDate(tx.confirmedAt) : shortDate(tx.createdAt)} · A copy has been sent to your notifications.
        </p>
      </div>
    </Screen>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-white p-3 shadow-card">
      <p className="text-[11px] text-brand-ink/45">{label}</p>
      <p className="mt-0.5 text-sm font-extrabold text-brand-ink">{value}</p>
    </div>
  );
}
