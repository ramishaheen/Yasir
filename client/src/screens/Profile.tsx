import type { ReactNode } from 'react';
import { useApp } from '../lib/store';
import { Screen, Header } from '../components/Screen';
import { Logo } from '../components/Logo';
import { User, Shield, CreditCard, Wallet, Lock, HelpCircle, LogOut, ChevronRight } from '../components/icons';

export function Profile() {
  const { me, nav, logout, toast } = useApp();
  const u = me?.user;

  const items: { icon: ReactNode; label: string; sub?: string; onClick: () => void }[] = [
    { icon: <User size={18} />, label: 'Personal information', onClick: () => toast('Profile editing is outside this prototype') },
    { icon: <Shield size={18} />, label: 'Identity verification', sub: u?.kycUpToDate ? 'Verified' : 'Pending', onClick: () => nav('kyc') },
    { icon: <CreditCard size={18} />, label: 'Payment methods', onClick: () => toast('Card management — coming soon') },
    { icon: <Wallet size={18} />, label: 'Spending limit', onClick: () => nav('spendingLimit') },
    { icon: <Lock size={18} />, label: 'Security settings', onClick: () => toast('Security settings — coming soon') },
    { icon: <HelpCircle size={18} />, label: 'Help & support', onClick: () => nav('support') },
  ];

  return (
    <Screen statusTone="dark" header={<Header title="Profile" />}>
      <div className="px-5 pb-24">
        <div className="flex items-center gap-4 rounded-3xl bg-gradient-to-br from-brand-ink to-brand-night p-5 text-white shadow-pop">
          <div className="grid h-14 w-20 place-items-center rounded-2xl bg-white">
            <Logo height={18} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-base font-extrabold">{u?.name}</p>
            <p className="truncate text-xs text-white/60">{u?.email}</p>
            {!!me?.user && <p className="truncate text-xs text-white/60">CRIF score {u?.crifScore ?? '—'}</p>}
          </div>
        </div>

        <div className="mt-4 overflow-hidden rounded-2xl bg-white shadow-card">
          {items.map((it, i) => (
            <button
              key={it.label}
              onClick={it.onClick}
              className={'flex w-full items-center gap-3 px-4 py-3.5 text-left ' + (i > 0 ? 'border-t border-black/5' : '')}
            >
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-cream text-brand-ink">{it.icon}</span>
              <span className="flex-1 text-sm font-bold text-brand-ink">{it.label}</span>
              {it.sub && (
                <span
                  className={
                    'text-xs font-semibold ' + (it.sub === 'Verified' ? 'text-emerald-600' : 'text-brand-orange')
                  }
                >
                  {it.sub}
                </span>
              )}
              <ChevronRight size={16} className="text-brand-ink/30" />
            </button>
          ))}
        </div>

        <button
          onClick={logout}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl border border-[#eceef2] bg-white py-3.5 text-sm font-bold text-red-600 shadow-card"
        >
          <LogOut size={18} /> Log out
        </button>
      </div>
    </Screen>
  );
}
