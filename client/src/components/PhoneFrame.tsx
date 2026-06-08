import type { ReactNode } from 'react';

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(' ');

export function StatusBar({ tone = 'dark' }: { tone?: 'dark' | 'light' }) {
  const c = tone === 'light' ? 'text-white' : 'text-brand-ink';
  return (
    <div className={cx('relative z-20 flex h-12 items-center justify-between px-7 pt-2 text-[15px] font-extrabold', c)}>
      <span className="tracking-tight">9:41</span>
      <div className="flex items-center gap-1.5">
        {/* signal */}
        <svg width="18" height="12" viewBox="0 0 18 12" fill="currentColor" aria-hidden>
          <rect x="0" y="8" width="3" height="4" rx="1" />
          <rect x="5" y="5" width="3" height="7" rx="1" />
          <rect x="10" y="2.5" width="3" height="9.5" rx="1" />
          <rect x="15" y="0" width="3" height="12" rx="1" />
        </svg>
        {/* wifi */}
        <svg width="16" height="12" viewBox="0 0 16 12" fill="currentColor" aria-hidden>
          <path d="M8 2C5.2 2 2.7 3 0.8 4.8l1.5 1.6C3.8 4.9 5.8 4 8 4s4.2.9 5.7 2.4l1.5-1.6C13.3 3 10.8 2 8 2Z" />
          <path d="M8 6c-1.7 0-3.2.7-4.3 1.8l1.6 1.6C6 8.8 6.9 8.4 8 8.4s2 .4 2.7 1l1.6-1.6C11.2 6.7 9.7 6 8 6Z" />
          <circle cx="8" cy="11" r="1.4" />
        </svg>
        {/* battery */}
        <svg width="26" height="13" viewBox="0 0 26 13" fill="none" aria-hidden>
          <rect x="0.5" y="0.5" width="22" height="12" rx="3" stroke="currentColor" opacity="0.4" />
          <rect x="2" y="2" width="17" height="9" rx="1.5" fill="currentColor" />
          <rect x="24" y="4" width="2" height="5" rx="1" fill="currentColor" opacity="0.4" />
        </svg>
      </div>
    </div>
  );
}

export function PhoneFrame({ children }: { children: ReactNode }) {
  return (
    // Full-bleed on real phones (< sm); a centered device mockup on larger screens.
    <div className="flex min-h-[100dvh] w-full flex-col items-center justify-center bg-brand-cream sm:gap-4 sm:bg-transparent sm:px-4 sm:py-6">
      <div className="relative h-[100dvh] w-full overflow-hidden bg-brand-cream sm:mx-auto sm:h-[min(844px,92vh)] sm:w-[390px] sm:rounded-[3rem] sm:bg-brand-ink sm:p-[10px] sm:shadow-pop">
        {/* dynamic-island / notch — only on the framed mockup */}
        <div className="absolute left-1/2 top-[18px] z-30 hidden h-7 w-28 -translate-x-1/2 rounded-full bg-black sm:block" />
        {/* screen */}
        <div className="relative h-full w-full overflow-hidden bg-brand-cream sm:rounded-[2.4rem]">
          {children}
          {/* home indicator — only on the framed mockup */}
          <div className="pointer-events-none absolute bottom-1.5 left-1/2 z-40 hidden h-1 w-32 -translate-x-1/2 rounded-full bg-black/20 sm:block" />
        </div>
      </div>
      <p className="hidden text-xs text-white/40 sm:block">Bank&nbsp;al&nbsp;Etihad · Yaser — interactive prototype</p>
    </div>
  );
}
