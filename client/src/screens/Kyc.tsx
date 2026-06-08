import { useState } from 'react';
import { useApp } from '../lib/store';
import { api } from '../lib/api';
import { Screen, Header } from '../components/Screen';
import { Button, Field } from '../components/ui';
import { Shield, Check } from '../components/icons';
import { SelfieCapture } from '../components/SelfieCapture';

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(' ');

function CaptureRow({ label, done, onClick }: { label: string; done: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={cx(
        'flex w-full items-center gap-3 rounded-2xl border-2 p-4 text-left transition',
        done ? 'border-emerald-400 bg-emerald-50' : 'border-dashed border-[#cfd2da] bg-white',
      )}
    >
      <span
        className={cx(
          'grid h-9 w-9 shrink-0 place-items-center rounded-full text-lg',
          done ? 'bg-emerald-500 text-white' : 'bg-black/5 text-brand-ink/50',
        )}
      >
        {done ? <Check size={18} /> : '＋'}
      </span>
      <span className="flex-1 text-sm font-bold text-brand-ink">{label}</span>
      <span className={cx('text-xs font-semibold', done ? 'text-emerald-600' : 'text-brand-ink/40')}>
        {done ? 'Captured' : 'Add'}
      </span>
    </button>
  );
}

export function Kyc() {
  const { back, nav, refresh, toast } = useApp();
  const [nationalNumber, setNationalNumber] = useState('');
  const [dob, setDob] = useState('');
  const [address, setAddress] = useState('');
  const [idCaptured, setIdCaptured] = useState(false);
  const [selfie, setSelfie] = useState(false);
  const [busy, setBusy] = useState(false);

  const valid =
    idCaptured && selfie && nationalNumber.trim().length >= 4 && dob.length >= 4 && address.trim().length >= 3;

  const submit = async () => {
    setBusy(true);
    try {
      await api.submitKyc(nationalNumber.trim(), dob, address.trim());
      await refresh();
      nav('eligibility');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not submit KYC');
      setBusy(false);
    }
  };

  return (
    <Screen
      statusTone="dark"
      header={<Header title="Verify your identity" onBack={back} />}
      footer={
        <Button disabled={busy || !valid} onClick={submit}>
          {busy ? 'Submitting…' : 'Continue'}
        </Button>
      }
    >
      <div className="space-y-4 px-5 pb-6">
        <p className="text-sm text-brand-ink/60">To activate your spending limit, please verify your identity.</p>

        <CaptureRow label="Upload Jordan National ID" done={idCaptured} onClick={() => setIdCaptured(true)} />

        {/* Liveness selfie */}
        <div className="rounded-2xl border-2 border-[#eceef2] bg-white p-4">
          <p className="mb-1 text-sm font-bold text-brand-ink">Selfie verification</p>
          <p className="mb-3 text-xs text-brand-ink/55">
            We'll scan your face — move your head slowly in a circle when prompted.
          </p>
          <SelfieCapture done={selfie} onComplete={() => setSelfie(true)} />
        </div>

        <Field
          label="National Number"
          value={nationalNumber}
          onChange={(e) => setNationalNumber(e.target.value.replace(/\D/g, '').slice(0, 10))}
          placeholder="10-digit national number"
          inputMode="numeric"
        />
        <Field label="Date of birth" type="date" value={dob} onChange={(e) => setDob(e.target.value)} />
        <Field label="Address" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Amman, Jordan" />

        <div className="flex items-start gap-2 rounded-2xl bg-[#e0f0f2] p-3 text-brand-teal">
          <Shield size={16} className="mt-0.5 shrink-0" />
          <p className="text-xs leading-relaxed">Your data is encrypted and used only for identity verification.</p>
        </div>
      </div>
    </Screen>
  );
}
