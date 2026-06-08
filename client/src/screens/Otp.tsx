import { useEffect, useState } from 'react';
import { useApp } from '../lib/store';
import { api, setToken } from '../lib/api';
import { Screen, Header } from '../components/Screen';
import { Button } from '../components/ui';

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(' ');

export function Otp() {
  const { params, back, nav, refresh, toast } = useApp();
  const userId = params.userId as string;
  const mobile = params.mobile as string;
  const [devOtp, setDevOtp] = useState(params.devOtp as string);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [seconds, setSeconds] = useState(30);

  useEffect(() => {
    if (seconds <= 0) return;
    const t = window.setInterval(() => setSeconds((s) => s - 1), 1000);
    return () => window.clearInterval(t);
  }, [seconds]);

  const verify = async () => {
    setBusy(true);
    try {
      const res = await api.verifyOtp(userId, code);
      setToken(res.token);
      await refresh();
      nav(res.kycStatus === 'VERIFIED' ? 'eligibility' : 'kyc');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Verification failed');
      setBusy(false);
    }
  };

  const resend = async () => {
    try {
      const r = await api.requestOtp(userId);
      setDevOtp(r.devOtp);
      setCode('');
      setSeconds(30);
      toast('A new code was sent');
    } catch {
      toast('Could not resend code');
    }
  };

  return (
    <Screen
      statusTone="dark"
      header={<Header title="Verify your mobile" onBack={back} />}
      footer={
        <Button disabled={busy || code.length !== 6} onClick={verify}>
          {busy ? 'Verifying…' : 'Verify'}
        </Button>
      }
    >
      <div className="px-5 pb-6">
        <p className="text-sm text-brand-ink/60">
          We sent a 6-digit code to <span className="font-bold text-brand-ink">{mobile}</span>.
        </p>

        <div className="relative mx-auto mt-6 w-fit">
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            inputMode="numeric"
            autoFocus
            aria-label="Verification code"
            className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0"
          />
          <div className="flex gap-2">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className={cx(
                  'grid h-14 w-11 place-items-center rounded-xl border-2 bg-white text-2xl font-extrabold text-brand-ink',
                  code.length === idx ? 'border-brand-orange' : 'border-[#e7e8ec]',
                )}
              >
                {code[idx] ?? ''}
              </div>
            ))}
          </div>
        </div>

        <div className="mt-5 text-center text-sm">
          {seconds > 0 ? (
            <span className="text-brand-ink/45">
              Resend code in 0:{seconds.toString().padStart(2, '0')}
            </span>
          ) : (
            <button onClick={resend} className="font-bold text-brand-orange">
              Resend code
            </button>
          )}
        </div>

        <div className="mt-5 rounded-2xl bg-brand-cream p-3 text-center text-xs text-brand-ink/55">
          No SMS gateway in this prototype — your code is <b className="text-brand-ink">{devOtp}</b>
        </div>
      </div>
    </Screen>
  );
}
