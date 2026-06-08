import { useState } from 'react';
import { useApp } from '../lib/store';
import { Screen, Header } from '../components/Screen';
import { Button } from '../components/ui';
import { Check, X, Lock, Shield } from '../components/icons';
import { api } from '../lib/api';

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(' ');

const TERMS = [
  'Bank al Etihad will query your credit profile and credit score with CRIF Jordan to assess your eligibility and determine your approved limit.',
  'Your approved limit is indicative and may change based on your salary, existing commitments and credit profile.',
  'If the facility is not used within 30 days of approval, it will expire and a fresh eligibility check will be required.',
  'Repayments are collected from your Bank al Etihad salary account on each installment due date. Profit rates are disclosed before you confirm any purchase.',
];

function CriterionRow({ label, detail, state }: { label: string; detail: string; state: 'pass' | 'fail' | 'pending' }) {
  const cfg = {
    pass: { ring: 'bg-emerald-100 text-emerald-700', icon: <Check size={16} /> },
    fail: { ring: 'bg-red-100 text-red-600', icon: <X size={16} /> },
    pending: { ring: 'bg-black/5 text-brand-ink/40', icon: <Lock size={14} /> },
  }[state];
  return (
    <div className="flex items-start gap-3 py-3">
      <span className={cx('mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full', cfg.ring)}>{cfg.icon}</span>
      <div className="flex-1">
        <p className="text-sm font-bold text-brand-ink">{label}</p>
        <p className="text-xs text-brand-ink/55">{detail}</p>
      </div>
    </div>
  );
}

export function Eligibility() {
  const { me, nav, back, toast } = useApp();
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);

  const preview = me?.criteriaPreview ?? [];
  const get = (key: string) => preview.find((c) => c.key === key);
  const kyc = get('kyc');
  const salary = get('salary');
  const dbr = get('dbr');

  const submit = async () => {
    setBusy(true);
    try {
      await api.consent();
      nav('checking');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not record consent');
      setBusy(false);
    }
  };

  return (
    <Screen
      statusTone="dark"
      header={<Header title="Activate Yaser" onBack={back} />}
      footer={
        <Button disabled={!agreed || busy} onClick={submit}>
          {busy ? 'Submitting…' : 'Agree & Continue'}
        </Button>
      }
    >
      <div className="px-5 pb-6">
        <p className="mb-5 text-sm leading-relaxed text-brand-ink/70">
          To activate Yaser we will query your CRIF credit profile. Your approved limit depends on the criteria below.
        </p>

        <div className="rounded-2xl bg-white px-4 shadow-card">
          <CriterionRow
            label="CRIF Terms & Conditions"
            detail={agreed ? 'Consent provided' : 'Consent required to query CRIF'}
            state={agreed ? 'pass' : 'pending'}
          />
          <div className="h-px bg-black/5" />
          <CriterionRow label={kyc?.label ?? 'KYC up to date'} detail={kyc?.detail ?? ''} state={kyc?.passed ? 'pass' : 'fail'} />
          <div className="h-px bg-black/5" />
          <CriterionRow label={salary?.label ?? 'Salary transferred for 3+ months'} detail={salary?.detail ?? ''} state={salary?.passed ? 'pass' : 'fail'} />
          <div className="h-px bg-black/5" />
          <CriterionRow label={dbr?.label ?? 'DBR within limit'} detail={dbr?.detail ?? ''} state={dbr?.passed ? 'pass' : 'fail'} />
        </div>

        {/* Terms & Conditions */}
        <div className="mt-5 flex items-center gap-2 text-brand-ink">
          <Shield size={16} className="text-brand-teal" />
          <p className="text-sm font-extrabold">Terms &amp; Conditions</p>
        </div>
        <div className="no-scrollbar mt-2 max-h-36 overflow-y-auto rounded-2xl border border-[#eceef2] bg-white p-4">
          <ol className="list-decimal space-y-2 pl-4 text-xs leading-relaxed text-brand-ink/70">
            {TERMS.map((t, i) => (
              <li key={i}>{t}</li>
            ))}
          </ol>
        </div>

        {/* Consent */}
        <button
          onClick={() => setAgreed((v) => !v)}
          className={cx(
            'mt-4 flex w-full items-start gap-3 rounded-2xl border-2 p-4 text-left transition',
            agreed ? 'border-brand-orange bg-orange-50' : 'border-[#eceef2] bg-white',
          )}
        >
          <span
            className={cx(
              'mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-md border-2 transition',
              agreed ? 'border-brand-orange bg-brand-orange text-white' : 'border-[#cfd2da] bg-white',
            )}
          >
            {agreed && <Check size={15} />}
          </span>
          <span className="text-[13px] leading-relaxed text-brand-ink">
            I authorise Bank al Etihad to obtain and query my credit profile and credit score from CRIF, and I confirm
            that I have read, understood, and agree to the Terms and Conditions set out above.
          </span>
        </button>
      </div>
    </Screen>
  );
}
