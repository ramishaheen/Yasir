import { useState, type ReactNode } from 'react';
import { Logo } from './Logo';
import { Button, Field } from './ui';
import { LogOut } from './icons';

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(' ');

export interface NavItem {
  key: string;
  label: string;
  icon: ReactNode;
}

export function DesktopShell({
  portalLabel,
  nav,
  active,
  onNav,
  onLogout,
  title,
  right,
  children,
}: {
  portalLabel: string;
  nav: NavItem[];
  active: string;
  onNav: (k: string) => void;
  onLogout: () => void;
  title: string;
  right?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex h-[100dvh] w-full overflow-hidden bg-brand-cream text-brand-ink">
      {/* Sidebar */}
      <aside className="flex w-60 shrink-0 flex-col bg-brand-ink text-white">
        <div className="flex items-center gap-2 px-5 py-5">
          <span className="inline-flex items-center rounded-lg bg-white px-2 py-1">
            <Logo height={16} />
          </span>
          <span className="text-xs font-bold uppercase tracking-wide text-white/60">{portalLabel}</span>
        </div>
        <nav className="flex-1 space-y-1 px-3">
          {nav.map((n) => (
            <button
              key={n.key}
              onClick={() => onNav(n.key)}
              className={cx(
                'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition',
                active === n.key ? 'bg-brand-orange text-white' : 'text-white/70 hover:bg-white/10',
              )}
            >
              <span className="grid h-5 w-5 place-items-center">{n.icon}</span>
              {n.label}
            </button>
          ))}
        </nav>
        <button
          onClick={onLogout}
          className="m-3 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-white/70 hover:bg-white/10"
        >
          <LogOut size={18} /> Log out
        </button>
      </aside>

      {/* Main */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-black/5 bg-white px-8 py-5">
          <h1 className="text-xl font-extrabold">{title}</h1>
          {right}
        </header>
        <main className="no-scrollbar flex-1 overflow-y-auto p-8">{children}</main>
      </div>
    </div>
  );
}

export function PortalLogin({
  portalLabel,
  subtitle,
  hint,
  onLogin,
}: {
  portalLabel: string;
  subtitle: string;
  hint?: ReactNode;
  onLogin: (email: string, password: string) => Promise<void>;
}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await onLogin(email.trim(), password);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Login failed');
      setBusy(false);
    }
  };

  return (
    <div className="grid h-[100dvh] w-full place-items-center bg-gradient-to-br from-brand-night to-brand-ink p-6">
      <div className="w-full max-w-sm rounded-3xl bg-white p-8 shadow-pop">
        <div className="mb-1 flex items-center gap-2">
          <span className="inline-flex items-center rounded-lg bg-white px-1">
            <Logo height={22} />
          </span>
          <span className="text-sm font-bold uppercase tracking-wide text-brand-ink/50">{portalLabel}</span>
        </div>
        <p className="mb-6 text-sm text-brand-ink/55">{subtitle}</p>
        <div className="space-y-3">
          <Field label="Email" value={email} onChange={(e) => setEmail(e.target.value)} autoCapitalize="none" placeholder="you@company.jo" />
          <Field label="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
          {error && <p className="text-sm font-semibold text-red-600">{error}</p>}
          <Button disabled={busy || !email || !password} onClick={submit}>
            {busy ? 'Logging in…' : 'Login'}
          </Button>
          {hint && <div className="rounded-2xl bg-brand-cream p-3 text-xs text-brand-ink/55">{hint}</div>}
        </div>
      </div>
    </div>
  );
}

export function StatCard({ label, value, sub, tone }: { label: string; value: ReactNode; sub?: string; tone?: 'orange' | 'teal' | 'ink' }) {
  const ring = tone === 'orange' ? 'border-l-brand-orange' : tone === 'teal' ? 'border-l-brand-teal' : 'border-l-brand-ink';
  return (
    <div className={cx('rounded-2xl border-l-4 bg-white p-5 shadow-card', ring)}>
      <p className="text-xs font-semibold uppercase tracking-wide text-brand-ink/45">{label}</p>
      <p className="mt-1 text-2xl font-extrabold text-brand-ink">{value}</p>
      {sub && <p className="mt-0.5 text-xs text-brand-ink/50">{sub}</p>}
    </div>
  );
}

export function Pill({ status }: { status: string }) {
  const map: Record<string, string> = {
    ACTIVE: 'bg-emerald-100 text-emerald-700',
    CONFIRMED: 'bg-emerald-100 text-emerald-700',
    Approved: 'bg-emerald-100 text-emerald-700',
    VERIFIED: 'bg-emerald-100 text-emerald-700',
    PAID: 'bg-emerald-100 text-emerald-700',
    RESOLVED: 'bg-emerald-100 text-emerald-700',
    PENDING: 'bg-amber-100 text-amber-700',
    OPEN: 'bg-amber-100 text-amber-700',
    Low: 'bg-emerald-100 text-emerald-700',
    Medium: 'bg-amber-100 text-amber-700',
    High: 'bg-red-100 text-red-600',
    SUSPENDED: 'bg-red-100 text-red-600',
    CLOSED: 'bg-red-100 text-red-600',
    EXPIRED: 'bg-red-100 text-red-600',
  };
  return <span className={cx('inline-block rounded-full px-2.5 py-1 text-xs font-bold', map[status] ?? 'bg-black/5 text-brand-ink')}>{status}</span>;
}
