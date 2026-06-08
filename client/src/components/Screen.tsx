import type { ReactNode } from 'react';
import { StatusBar } from './PhoneFrame';
import { ChevronLeft } from './icons';

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(' ');

export function Header({
  title,
  onBack,
  right,
  dark,
}: {
  title?: ReactNode;
  onBack?: () => void;
  right?: ReactNode;
  dark?: boolean;
}) {
  return (
    <div className={cx('flex items-center gap-1 px-3 pb-3 pt-1', dark ? 'text-white' : 'text-brand-ink')}>
      {onBack ? (
        <button
          onClick={onBack}
          aria-label="Back"
          className={cx('grid h-10 w-10 place-items-center rounded-full transition', dark ? 'hover:bg-white/10' : 'hover:bg-black/5')}
        >
          <ChevronLeft />
        </button>
      ) : (
        <div className="w-3" />
      )}
      <h1 className="flex-1 text-[19px] font-extrabold tracking-tight">{title}</h1>
      {right}
    </div>
  );
}

export function Screen({
  statusTone = 'dark',
  header,
  footer,
  children,
  bodyClassName,
}: {
  statusTone?: 'dark' | 'light';
  header?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  bodyClassName?: string;
}) {
  return (
    <div className="flex h-full flex-col">
      <StatusBar tone={statusTone} />
      {header}
      <div className={cx('no-scrollbar flex-1 overflow-y-auto', bodyClassName)}>{children}</div>
      {footer && (
        <div className="border-t border-black/5 bg-white/95 px-4 pb-7 pt-3 backdrop-blur">{footer}</div>
      )}
    </div>
  );
}
