import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from 'react';

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(' ');

export function Field({
  label,
  className,
  ...props
}: { label: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold text-brand-ink/60">{label}</span>
      <input
        {...props}
        className={cx(
          'w-full rounded-2xl border border-[#e7e8ec] bg-white px-4 py-3.5 text-[15px] text-brand-ink outline-none transition placeholder:text-brand-ink/30 focus:border-brand-orange',
          className,
        )}
      />
    </label>
  );
}

type Variant = 'primary' | 'secondary' | 'ghost' | 'dark';

export function Button({
  children,
  variant = 'primary',
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  const styles: Record<Variant, string> = {
    primary:
      'bg-brand-orange text-white shadow-glow hover:bg-brand-orangeCta active:scale-[0.98] disabled:bg-[#e3e4e8] disabled:text-[#a9adb8] disabled:shadow-none',
    secondary: 'bg-white text-brand-ink border border-[#e7e8ec] hover:border-brand-orange active:scale-[0.98]',
    ghost: 'bg-transparent text-brand-ink hover:bg-black/5 active:scale-[0.98]',
    dark: 'bg-brand-ink text-white hover:bg-brand-night active:scale-[0.98] disabled:opacity-40',
  };
  return (
    <button
      className={cx(
        'w-full rounded-2xl px-5 py-4 text-[15px] font-bold transition disabled:cursor-not-allowed',
        styles[variant],
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={cx(
        'relative inline-flex h-[30px] w-[52px] shrink-0 cursor-pointer items-center rounded-full px-[3px] outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-brand-orange/40',
        checked ? 'bg-brand-orange' : 'bg-[#d9dbe1]',
      )}
    >
      <span
        className={cx(
          'pointer-events-none block h-6 w-6 rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,0.25)] transition-transform duration-200',
          checked ? 'translate-x-[22px]' : 'translate-x-0',
        )}
      />
    </button>
  );
}

export function Spinner({ className }: { className?: string }) {
  return (
    <svg className={cx('animate-spin', className)} width="20" height="20" viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" opacity="0.25" />
      <path d="M22 12a10 10 0 0 0-10-10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx('rounded-2xl bg-white p-4 shadow-card', className)}>{children}</div>;
}

export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'green' | 'orange' | 'red' | 'teal' }) {
  const tones: Record<string, string> = {
    neutral: 'bg-black/5 text-brand-ink',
    green: 'bg-emerald-100 text-emerald-700',
    orange: 'bg-orange-100 text-brand-orange',
    red: 'bg-red-100 text-red-600',
    teal: 'bg-[#e0f0f2] text-brand-teal',
  };
  return (
    <span className={cx('inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold', tones[tone])}>
      {children}
    </span>
  );
}
