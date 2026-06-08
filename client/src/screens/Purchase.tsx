import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useApp } from '../lib/store';
import { Screen, Header } from '../components/Screen';
import { Button, Spinner } from '../components/ui';
import { Wallet, CreditCard, Check, Gift } from '../components/icons';
import { api } from '../lib/api';
import { money, dayMonth } from '../lib/format';
import type { Quote, Vendor, PaymentMethod } from '../lib/types';

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(' ');

const MIN = 20;
const TENORS: { months: number; rate: string }[] = [
  { months: 3, rate: '0% profit' },
  { months: 6, rate: '8% p.a.' },
  { months: 9, rate: '10% p.a.' },
  { months: 12, rate: '12% p.a.' },
];

const METHODS: { key: PaymentMethod; label: string; sub: string; icon: ReactNode }[] = [
  { key: 'SALARY_ACCOUNT', label: 'Salary account', sub: 'Auto-debit on each due date', icon: <Wallet size={20} /> },
  { key: 'DEBIT_CARD', label: 'Debit / Credit card', sub: 'Pay installments with your card', icon: <CreditCard size={20} /> },
];

export function Purchase() {
  const { me, params, nav, back } = useApp();
  const vendor = params.vendor as Vendor;
  const avail = Math.floor(me?.facility?.availableLimit ?? 0);

  const [amount, setAmount] = useState<number>(Math.min(500, avail));
  const [tenor, setTenor] = useState<number>(6);
  const [method, setMethod] = useState<PaymentMethod>('SALARY_ACCOUNT');
  const [quote, setQuote] = useState<Quote | null>(null);
  const [within, setWithin] = useState(true);
  const [loading, setLoading] = useState(false);
  const timer = useRef<number>();

  useEffect(() => {
    if (!amount || amount < 1) {
      setQuote(null);
      return;
    }
    setLoading(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(async () => {
      try {
        const r = await api.quote(amount, tenor);
        setQuote(r.quote);
        setWithin(r.withinLimit);
      } catch {
        setQuote(null);
      } finally {
        setLoading(false);
      }
    }, 260);
    return () => window.clearTimeout(timer.current);
  }, [amount, tenor]);

  const tooLow = amount < MIN;
  const tooHigh = amount > avail;
  const canContinue = !!quote && within && !tooLow && !tooHigh;

  return (
    <Screen
      statusTone="dark"
      header={<Header title={`${vendor?.emoji ?? ''} ${vendor?.name ?? 'Purchase'}`} onBack={back} />}
      footer={
        <Button disabled={!canContinue} onClick={() => nav('review', { vendor, amount, tenor, quote, method })}>
          Review breakdown
        </Button>
      }
    >
      <div className="px-5 pb-6">
        {/* Amount */}
        <div className="rounded-3xl bg-white p-5 shadow-card">
          <p className="text-center text-xs font-semibold uppercase tracking-wide text-brand-ink/40">Purchase amount</p>
          <div className="mt-2 flex items-center justify-center gap-2">
            <span className="text-2xl font-bold text-brand-ink/40">JOD</span>
            <input
              type="number"
              value={Number.isNaN(amount) ? '' : amount}
              min={0}
              max={avail}
              onChange={(e) => setAmount(Math.max(0, Math.min(avail, Math.round(Number(e.target.value)))))}
              className="w-40 bg-transparent text-center text-5xl font-extrabold text-brand-ink outline-none"
            />
          </div>
          <input
            type="range"
            className="brand-range mt-5 w-full"
            min={0}
            max={avail}
            step={10}
            value={Math.min(amount, avail)}
            onChange={(e) => setAmount(Number(e.target.value))}
          />
          <div className="mt-1 flex justify-between text-[11px] text-brand-ink/40">
            <span>JOD 0</span>
            <span>Max {money(avail)}</span>
          </div>
          {tooLow && <p className="mt-2 text-center text-xs font-semibold text-brand-orange">Minimum purchase is {money(MIN)}</p>}
          {tooHigh && <p className="mt-2 text-center text-xs font-semibold text-red-600">Exceeds your available limit</p>}
        </div>

        {/* Number of installments */}
        <p className="mb-2 mt-5 text-sm font-extrabold text-brand-ink">Number of installments</p>
        <div className="grid grid-cols-4 gap-2">
          {TENORS.map((t) => (
            <button
              key={t.months}
              onClick={() => setTenor(t.months)}
              className={cx(
                'rounded-2xl border-2 py-3 text-center transition',
                tenor === t.months ? 'border-brand-orange bg-orange-50' : 'border-[#eceef2] bg-white',
              )}
            >
              <span className="block text-base font-extrabold text-brand-ink">{t.months}</span>
              <span className="block text-[10px] text-brand-ink/50">months</span>
              <span className={cx('mt-1 block text-[10px] font-bold', t.months === 3 ? 'text-emerald-600' : 'text-brand-ink/45')}>
                {t.rate}
              </span>
            </button>
          ))}
        </div>

        {/* Payment schedule timeline */}
        {quote && (
          <>
            <p className="mb-2 mt-5 text-sm font-extrabold text-brand-ink">Payment schedule (JOD)</p>
            <div className="no-scrollbar flex gap-3 overflow-x-auto rounded-2xl bg-white p-4 shadow-card">
              {quote.installments.map((ins, i) => {
                const pct = Math.round(((i + 1) / quote.installments.length) * 100);
                return (
                  <div key={ins.number} className="flex w-14 shrink-0 flex-col items-center gap-1.5">
                    <div
                      className="h-9 w-9 rounded-full ring-1 ring-[#e7e8ec]"
                      style={{ background: `conic-gradient(#FA6428 0% ${pct}%, #EDEEF1 ${pct}% 100%)` }}
                    />
                    <span className="text-[11px] font-extrabold text-brand-ink">{ins.amount.toFixed(0)}</span>
                    <span className="text-[10px] leading-tight text-brand-ink/45">{dayMonth(ins.dueDate)}</span>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* Cashback */}
        {quote && quote.cashbackEarned > 0 && (
          <div className="mt-3 flex items-center gap-2 rounded-2xl bg-emerald-50 p-3 text-emerald-700">
            <Gift size={18} className="shrink-0" />
            <p className="text-xs font-semibold">
              Earn {money(quote.cashbackEarned)} cashback when you complete this purchase.
            </p>
          </div>
        )}

        {/* Repayment method */}
        <p className="mb-2 mt-5 text-sm font-extrabold text-brand-ink">Repayment method</p>
        <div className="space-y-2">
          {METHODS.map((m) => {
            const sel = method === m.key;
            return (
              <button
                key={m.key}
                onClick={() => setMethod(m.key)}
                className={cx(
                  'flex w-full items-center gap-3 rounded-2xl border-2 p-3 text-left transition',
                  sel ? 'border-brand-orange bg-orange-50' : 'border-[#eceef2] bg-white',
                )}
              >
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-cream text-brand-ink">{m.icon}</span>
                <span className="flex-1">
                  <span className="block text-sm font-bold text-brand-ink">{m.label}</span>
                  <span className="block text-xs text-brand-ink/55">{m.sub}</span>
                </span>
                <span
                  className={cx(
                    'grid h-5 w-5 shrink-0 place-items-center rounded-full border-2',
                    sel ? 'border-brand-orange bg-brand-orange text-white' : 'border-[#cfd2da]',
                  )}
                >
                  {sel && <Check size={12} />}
                </span>
              </button>
            );
          })}
        </div>

        {/* Plan summary */}
        <div className="mt-5 rounded-3xl bg-gradient-to-br from-brand-teal to-[#033a44] p-5 text-white shadow-pop">
          <p className="text-xs text-white/60">Monthly installment</p>
          <div className="flex items-end gap-2">
            <p className="text-3xl font-extrabold">{quote ? money(quote.monthlyInstallment) : '—'}</p>
            {loading && <Spinner className="mb-2 h-4 w-4 text-white/70" />}
          </div>
          <p className="text-xs text-white/55">{quote ? `${quote.tenorMonths} payments` : 'Enter an amount'}</p>

          <div className="mt-4 space-y-2 border-t border-white/15 pt-3 text-sm">
            <Row label="Purchase amount" value={quote ? money(quote.amount) : '—'} />
            <Row label="Profit / fees" value={quote ? money(quote.totalProfit) : '—'} />
            <Row label="Total payable" value={quote ? money(quote.totalPayable) : '—'} bold />
          </div>
        </div>
      </div>
    </Screen>
  );
}

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-white/65">{label}</span>
      <span className={bold ? 'font-extrabold' : 'font-semibold'}>{value}</span>
    </div>
  );
}
