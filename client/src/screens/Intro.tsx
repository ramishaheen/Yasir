import { useApp } from '../lib/store';
import { StatusBar } from '../components/PhoneFrame';
import { Logo } from '../components/Logo';
import { Button } from '../components/ui';
import { ChevronLeft, Check, ArrowRight } from '../components/icons';

const benefits = [
  'Split any purchase into 3, 6, 9 or 12 months',
  '0% profit on 3-month plans',
  'Instant decision — your limit in seconds',
  'One QR code to pay at any partner store',
];

export function Intro() {
  const { me, nav, back } = useApp();
  const status = me?.facility?.status;
  const cta = status === 'ACTIVE' ? 'Open Yaser' : status === 'EXPIRED' ? 'Reactivate Yaser' : 'Activate Yaser';
  const go = () => (status === 'ACTIVE' ? nav('result') : nav('eligibility'));

  return (
    <div className="flex h-full flex-col bg-gradient-to-b from-brand-night to-brand-ink text-white">
      <StatusBar tone="light" />
      <div className="px-3 pt-1">
        <button onClick={back} aria-label="Back" className="grid h-10 w-10 place-items-center rounded-full hover:bg-white/10">
          <ChevronLeft />
        </button>
      </div>

      <div className="flex flex-1 flex-col px-6">
        <div className="flex flex-1 flex-col items-center justify-center text-center">
          <div className="mb-7 inline-flex items-center rounded-3xl bg-white px-6 py-5 shadow-pop">
            <Logo height={40} />
          </div>
          <h1 className="text-[26px] font-extrabold leading-tight">Buy Now, Pay Later</h1>
          <p className="mt-2 max-w-[18rem] text-sm text-white/65">
            Shop with Bank al Etihad partners today and split the cost over time — approved against your salary and CRIF profile.
          </p>
        </div>

        <div className="space-y-3 pb-2">
          {benefits.map((b) => (
            <div key={b} className="flex items-center gap-3">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand-orange/20 text-brand-orange">
                <Check size={16} />
              </span>
              <span className="text-sm text-white/85">{b}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="px-5 pb-9 pt-4">
        <Button onClick={go}>
          <span className="inline-flex items-center justify-center gap-2">
            {cta} <ArrowRight size={18} />
          </span>
        </Button>
        <p className="mt-3 text-center text-[11px] text-white/40">Powered by Bank al Etihad · CRIF credit assessment</p>
      </div>
    </div>
  );
}
