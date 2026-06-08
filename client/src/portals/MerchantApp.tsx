import { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { merchantApi, setMerchantToken, getMerchantToken } from '../lib/portalApi';
import { DesktopShell, PortalLogin, StatCard, Pill, type NavItem } from '../components/DesktopShell';
import { Button, Field, Spinner } from '../components/ui';
import { Home, Receipt, CreditCard, Wallet, TrendingUp } from '../components/icons';
import { money, money0, shortDate } from '../lib/format';

const NAV: NavItem[] = [
  { key: 'dashboard', label: 'Dashboard', icon: <Home size={18} /> },
  { key: 'orders', label: 'Orders', icon: <Receipt size={18} /> },
  { key: 'links', label: 'Payment Links', icon: <CreditCard size={18} /> },
  { key: 'settlements', label: 'Settlements', icon: <Wallet size={18} /> },
  { key: 'analytics', label: 'Analytics', icon: <TrendingUp size={18} /> },
];
const TITLES: Record<string, string> = {
  dashboard: 'Dashboard',
  orders: 'Orders',
  links: 'Payment Links',
  settlements: 'Settlements',
  analytics: 'Business Analytics',
};

export function MerchantApp() {
  const [authed, setAuthed] = useState(!!getMerchantToken());
  const [page, setPage] = useState('dashboard');

  if (!authed)
    return (
      <PortalLogin
        portalLabel="Business"
        subtitle="Log in to your Yaser Business account"
        hint={
          <>
            Demo: <b>merchant@atimar.jo</b> / <b>merchant123</b>
          </>
        }
        onLogin={async (e, p) => {
          const r = await merchantApi.login(e, p);
          setMerchantToken(r.token);
          setAuthed(true);
        }}
      />
    );

  return (
    <DesktopShell
      portalLabel="Business"
      nav={NAV}
      active={page}
      onNav={setPage}
      onLogout={() => {
        setMerchantToken(null);
        setAuthed(false);
      }}
      title={TITLES[page]}
    >
      {page === 'dashboard' && <Dashboard onNav={setPage} />}
      {page === 'orders' && <Orders />}
      {page === 'links' && <Links />}
      {page === 'settlements' && <Settlements />}
      {page === 'analytics' && <Analytics />}
    </DesktopShell>
  );
}

function Loading() {
  return (
    <div className="grid place-items-center py-20 text-brand-orange">
      <Spinner className="h-7 w-7" />
    </div>
  );
}

function Dashboard({ onNav }: { onNav: (p: string) => void }) {
  const [d, setD] = useState<any>(null);
  useEffect(() => {
    merchantApi.dashboard().then(setD).catch(() => {});
  }, []);
  if (!d) return <Loading />;
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-4 gap-4">
        <StatCard label="Today's sales" value={money0(d.todaySales)} tone="orange" />
        <StatCard label="Approved orders" value={d.approved} tone="teal" />
        <StatCard label="Pending orders" value={d.pending} />
        <StatCard label="Next settlement" value={money0(d.settlementAmount)} tone="teal" />
      </div>
      <div className="flex gap-3">
        <Button className="w-auto px-5" onClick={() => onNav('links')}>
          Create payment link
        </Button>
        <Button variant="secondary" className="w-auto px-5" onClick={() => onNav('orders')}>
          View orders
        </Button>
      </div>
      <div>
        <h2 className="mb-3 text-sm font-extrabold">Recent orders</h2>
        <Table
          head={['Reference', 'Customer', 'Amount', 'Status']}
          rows={d.recent.map((o: any) => [o.reference, o.customer, money(o.amount), <Pill key={o.id} status={o.status} />])}
          empty="No orders yet"
        />
      </div>
    </div>
  );
}

function Orders() {
  const [orders, setOrders] = useState<any[] | null>(null);
  const [filter, setFilter] = useState('ALL');
  useEffect(() => {
    merchantApi.orders().then((r: any) => setOrders(r.orders)).catch(() => {});
  }, []);
  if (!orders) return <Loading />;
  const filtered = orders.filter((o) => filter === 'ALL' || o.status === filter);
  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        {['ALL', 'CONFIRMED', 'PENDING'].map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={
              'rounded-full px-4 py-2 text-xs font-bold ' +
              (filter === f ? 'bg-brand-orange text-white' : 'bg-white text-brand-ink shadow-card')
            }
          >
            {f === 'ALL' ? 'All' : f === 'CONFIRMED' ? 'Approved' : 'Pending'}
          </button>
        ))}
      </div>
      <Table
        head={['Reference', 'Customer', 'Plan', 'Amount', 'Status', 'Date']}
        rows={filtered.map((o) => [
          o.reference,
          o.customer,
          `${o.tenorMonths} mo`,
          money(o.amount),
          <Pill key={o.id} status={o.status} />,
          shortDate(o.createdAt),
        ])}
        empty="No matching orders"
      />
    </div>
  );
}

function Links() {
  const [links, setLinks] = useState<any[]>([]);
  const [form, setForm] = useState({ customerName: '', customerMobile: '', productName: '', amount: '' });
  const [plans, setPlans] = useState<number[]>([3, 6, 12]);
  const [created, setCreated] = useState<any>(null);
  const [busy, setBusy] = useState(false);

  const load = () => merchantApi.links().then((r: any) => setLinks(r.links)).catch(() => {});
  useEffect(() => {
    load();
  }, []);

  const togglePlan = (p: number) => setPlans((cur) => (cur.includes(p) ? cur.filter((x) => x !== p) : [...cur, p].sort((a, b) => a - b)));

  const submit = async () => {
    setBusy(true);
    try {
      const r: any = await merchantApi.createLink({
        customerName: form.customerName,
        customerMobile: form.customerMobile,
        productName: form.productName,
        amount: Number(form.amount),
        plans,
      });
      setCreated(r.link);
      setForm({ customerName: '', customerMobile: '', productName: '', amount: '' });
      load();
    } catch {
      /* ignore */
    } finally {
      setBusy(false);
    }
  };

  const valid = form.customerName && form.customerMobile && form.productName && Number(form.amount) > 0 && plans.length;

  return (
    <div className="grid grid-cols-2 gap-6">
      <div className="rounded-2xl bg-white p-6 shadow-card">
        <h2 className="mb-4 text-sm font-extrabold">Create Yaser payment link</h2>
        <div className="space-y-3">
          <Field label="Customer name" value={form.customerName} onChange={(e) => setForm({ ...form, customerName: e.target.value })} />
          <Field label="Customer mobile" value={form.customerMobile} onChange={(e) => setForm({ ...form, customerMobile: e.target.value })} placeholder="+962 …" />
          <Field label="Product / service" value={form.productName} onChange={(e) => setForm({ ...form, productName: e.target.value })} />
          <Field label="Amount (JOD)" type="number" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
          <div>
            <p className="mb-1.5 text-xs font-semibold text-brand-ink/60">Available plans</p>
            <div className="flex gap-2">
              {[3, 6, 9, 12].map((p) => (
                <button
                  key={p}
                  onClick={() => togglePlan(p)}
                  className={
                    'rounded-xl border-2 px-3 py-2 text-xs font-bold ' +
                    (plans.includes(p) ? 'border-brand-orange bg-orange-50 text-brand-ink' : 'border-[#eceef2] text-brand-ink/50')
                  }
                >
                  {p} mo
                </button>
              ))}
            </div>
          </div>
          <Button disabled={busy || !valid} onClick={submit}>
            {busy ? 'Generating…' : 'Generate link'}
          </Button>
        </div>
      </div>

      <div className="space-y-4">
        {created && (
          <div className="rounded-2xl bg-white p-6 text-center shadow-card">
            <h2 className="mb-3 text-sm font-extrabold">Share with customer</h2>
            <div className="mx-auto w-fit rounded-2xl border border-[#eceef2] p-3">
              <QRCodeSVG value={created.payload} size={150} level="M" fgColor="#282D3C" />
            </div>
            <p className="mt-3 break-all text-xs font-semibold text-brand-orange">{created.url}</p>
            <p className="mt-1 text-xs text-brand-ink/55">{created.productName} · {money(created.amount)}</p>
          </div>
        )}
        <div className="rounded-2xl bg-white p-4 shadow-card">
          <h2 className="mb-2 text-sm font-extrabold">Recent links</h2>
          <Table
            head={['Customer', 'Product', 'Amount', 'Status']}
            rows={links.map((l) => [l.customerName, l.productName, money(l.amount), <Pill key={l.id} status={l.status} />])}
            empty="No links yet"
          />
        </div>
      </div>
    </div>
  );
}

function Settlements() {
  const [d, setD] = useState<any>(null);
  useEffect(() => {
    merchantApi.settlements().then(setD).catch(() => {});
  }, []);
  if (!d) return <Loading />;
  return (
    <div className="space-y-6">
      {d.next && (
        <div className="rounded-2xl bg-gradient-to-br from-brand-ink to-brand-night p-6 text-white shadow-pop">
          <p className="text-xs text-white/55">Next settlement</p>
          <p className="text-3xl font-extrabold">{money0(d.next.amount)}</p>
          <p className="text-xs text-white/55">scheduled {shortDate(d.next.scheduledFor)}</p>
        </div>
      )}
      <Table
        head={['Date', 'Amount', 'Status']}
        rows={d.settlements.map((s: any) => [shortDate(s.scheduledFor), money(s.amount), <Pill key={s.id} status={s.status} />])}
        empty="No settlements"
      />
    </div>
  );
}

function Analytics() {
  const [d, setD] = useState<any>(null);
  useEffect(() => {
    merchantApi.analytics().then(setD).catch(() => {});
  }, []);
  if (!d) return <Loading />;
  const maxTenor = Math.max(1, ...d.byTenor.map((t: any) => t.count));
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-3 gap-4">
        <StatCard label="Sales via Yaser" value={money0(d.totalSales)} tone="orange" />
        <StatCard label="Orders" value={d.count} tone="teal" />
        <StatCard label="Avg. order value" value={money0(d.aov)} />
      </div>
      <div className="rounded-2xl bg-white p-6 shadow-card">
        <h2 className="mb-4 text-sm font-extrabold">Orders by plan length</h2>
        <div className="flex items-end gap-6">
          {d.byTenor.map((t: any) => (
            <div key={t.tenor} className="flex flex-1 flex-col items-center gap-2">
              <div className="flex h-32 w-full items-end">
                <div className="w-full rounded-t-lg bg-brand-orange" style={{ height: `${(t.count / maxTenor) * 100}%` }} />
              </div>
              <span className="text-xs font-bold text-brand-ink">{t.count}</span>
              <span className="text-[11px] text-brand-ink/50">{t.tenor} months</span>
            </div>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <StatCard label="Unique customers" value={d.uniqueCustomers} />
        <StatCard label="Repeat buyers" value={d.repeatBuyers} />
      </div>
    </div>
  );
}

function Table({ head, rows, empty }: { head: string[]; rows: any[][]; empty: string }) {
  return (
    <div className="overflow-hidden rounded-2xl bg-white shadow-card">
      <div className="grid border-b border-black/5 bg-brand-cream px-4 py-2.5 text-[11px] font-bold uppercase tracking-wide text-brand-ink/45" style={{ gridTemplateColumns: `repeat(${head.length}, 1fr)` }}>
        {head.map((h) => (
          <span key={h}>{h}</span>
        ))}
      </div>
      {rows.length === 0 ? (
        <p className="px-4 py-8 text-center text-sm text-brand-ink/40">{empty}</p>
      ) : (
        rows.map((r, i) => (
          <div key={i} className="grid items-center border-b border-black/5 px-4 py-3 text-sm last:border-0" style={{ gridTemplateColumns: `repeat(${head.length}, 1fr)` }}>
            {r.map((c, j) => (
              <span key={j} className="truncate pr-2 text-brand-ink/80">
                {c}
              </span>
            ))}
          </div>
        ))
      )}
    </div>
  );
}
