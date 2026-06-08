import { useState } from 'react';
import { useApp } from '../lib/store';
import { StatusBar } from '../components/PhoneFrame';
import { Button } from '../components/ui';
import { ArrowRight } from '../components/icons';

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(' ');

const SLIDES = [
  { emoji: '🛍️', title: 'Shop Today', text: 'Buy from your favourite stores across Jordan — online or in person.' },
  { emoji: '🗓️', title: 'Choose Your Plan', text: 'Split your payment into 3, 6, 9 or 12 easy monthly installments.' },
  { emoji: '🔒', title: 'Pay with Confidence', text: 'Transparent payments, smart reminders, and secure checkout.' },
];

export function Onboarding() {
  const { nav } = useApp();
  const [i, setI] = useState(0);
  const last = i === SLIDES.length - 1;
  const slide = SLIDES[i];

  return (
    <div className="flex h-full flex-col bg-gradient-to-b from-brand-night to-brand-ink text-white">
      <StatusBar tone="light" />

      <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
        <div className="mb-8 grid h-36 w-36 place-items-center rounded-full bg-white/10 text-7xl">{slide.emoji}</div>
        <h1 className="text-2xl font-extrabold">{slide.title}</h1>
        <p className="mt-3 max-w-[18rem] text-sm leading-relaxed text-white/65">{slide.text}</p>
      </div>

      <div className="px-6 pb-9">
        <div className="mb-5 flex justify-center gap-2">
          {SLIDES.map((_, idx) => (
            <span
              key={idx}
              className={cx('h-2 rounded-full transition-all', idx === i ? 'w-6 bg-brand-orange' : 'w-2 bg-white/25')}
            />
          ))}
        </div>
        <Button onClick={() => (last ? nav('register') : setI(i + 1))}>
          <span className="inline-flex items-center justify-center gap-2">
            {last ? 'Get Started' : 'Next'} <ArrowRight size={18} />
          </span>
        </Button>
        <button
          onClick={() => nav('login')}
          className="mt-3 w-full py-2 text-center text-sm font-semibold text-white/70 hover:text-white"
        >
          I already have an account
        </button>
      </div>
    </div>
  );
}
