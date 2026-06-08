import type { ScreenName } from '../lib/store';
import { Home, Store, User, Calendar, Scan } from './icons';

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(' ');

const TABS: { key: ScreenName; label: string; icon: typeof Home; center?: boolean }[] = [
  { key: 'home', label: 'Home', icon: Home },
  { key: 'stores', label: 'Stores', icon: Store },
  { key: 'scan', label: 'Scan', icon: Scan, center: true },
  { key: 'payments', label: 'Payments', icon: Calendar },
  { key: 'profile', label: 'Profile', icon: User },
];

export const TAB_SCREENS: ScreenName[] = ['home', 'stores', 'scan', 'payments', 'profile'];

export function BottomNav({ active, onTab }: { active: ScreenName; onTab: (t: ScreenName) => void }) {
  return (
    <div className="absolute inset-x-0 bottom-0 z-40 flex items-end justify-around border-t border-black/5 bg-white/95 px-2 pb-5 pt-2 backdrop-blur">
      {TABS.map((t) => {
        const Icon = t.icon;
        const on = active === t.key;
        if (t.center) {
          return (
            <button key={t.key} onClick={() => onTab(t.key)} className="-mt-7 flex flex-col items-center">
              <span className="grid h-14 w-14 place-items-center rounded-full bg-gradient-to-br from-brand-orange to-brand-orangeCta text-white shadow-glow active:scale-95">
                <Icon size={24} />
              </span>
              <span className="mt-1 text-[10px] font-semibold text-brand-ink/60">{t.label}</span>
            </button>
          );
        }
        return (
          <button key={t.key} onClick={() => onTab(t.key)} className="flex flex-1 flex-col items-center gap-1 py-1">
            <Icon size={22} className={on ? 'text-brand-orange' : 'text-brand-ink/40'} />
            <span className={cx('text-[10px] font-semibold', on ? 'text-brand-orange' : 'text-brand-ink/40')}>
              {t.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
