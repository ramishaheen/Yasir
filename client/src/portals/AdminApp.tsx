import { useEffect, useState } from 'react';
import { adminApi, setAdminToken, getAdminToken } from '../lib/portalApi';
import { DesktopShell, PortalLogin, StatCard, Pill, type NavItem } from '../components/DesktopShell';
import { Button, Spinner } from '../components/ui';
import { Home, User, Store, Wallet, Shield, Check, Receipt, HelpCircle, X } from '../components/icons';
import { money, money0, shortDate } from '../lib/format';

const NAV: NavItem[] = [
  { key: 'overview', label: 'Overview', icon: <Home size={18} /> },
  { key: 'customers', label: 'Customers', icon: <User size={18} /> },
  { key: 'merchants', label: 'Merchants', icon: <Store size={18} /> },
  { key: 'payments', label: 'Payments', icon: <Wallet size={18} /> },
  { key: 'risk', label: 'Risk Engine', icon: <Shield size={18} /> },
  { key: 'kyc', label: 'KYC Review', icon: <Check size={18} /> },
  { key: 'disputes', label: 'Disputes', icon: <HelpCircle size={18} /> },
  { key: 'audit', label: 'Audit Logs', icon: <Receipt size={18} /> },
];
const TITLES: Record<string, string> = {
  overview: 'Operations Overview',
  customers: 'Customer Management',
  merchants: 'Merchant Management',
  payments: 'Payment Monitoring',
  risk: 'Risk Engine',
  kyc: 'KYC Review (AI-assisted)',
  disputes: 'Disputes',
  audit: 'Audit Logs',
};

export function AdminApp() {
  const [authed, setAuthed] = useState(!!getAdminToken());
  const [page, setPage] = useState('overview');

  if (!authed)
    return (
      <PortalLogin
        portalLabel="Admin"
        subtitle="Yaser operations console"
        hint={
          <>
            Demo: <b>admin@yaser.jo</b> / <b>admin123</b>
          </>
        }
        onLogin={async (e, p) => {
          const r = await adminApi.login(e, p);
          setAdminToken(r.token);
          setAuthed(true);
        }}
      />
    );

  return (
    <DesktopShell
      portalLabel="Admin"
      nav={NAV}
      active={page}
      onNav={setPage}
      onLogout={() => {
        setAdminToken(null);
        setAuthed(false);
      }}
      title={TITLES[page]}
    >
      {page === 'overview' && <Overview />}
      {page === 'customers' && <Customers />}
      {page === 'merchants' && <Merchants />}
      {page === 'payments' && <Payments />}
      {page === 'risk' && <Risk />}
      {page === 'kyc' && <Kyc />}
      {page === 'disputes' && <Disputes />}
      {page === 'audit' && <Audit />}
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

function Overview() {
  const [d, setD] = useState<any>(null);
  useEffect(() => {
    adminApi.overview().then(setD).catch(() => {});
  }, []);
  if (!d) return <Loading />;
  return (
    <div className="grid grid-cols-3 gap-4">
      <StatCard label="Total customers" value={d.customers.toLocaleString()} tone="teal" />
      <StatCard label="Active merchants" value={d.merchants.toLocaleString()} tone="teal" />
      <StatCard label="Active plans" value={d.activePlans.toLocaleString()} />
      <StatCard label="Transaction volume" value={money0(d.volume)} tone="orange" />
      <StatCard label="Confirmed transactions" value={d.transactions.toLocaleString()} />
      <StatCard label="Pending KYC" value={d.pendingKyc} sub={`${d.openDisputes} open disputes`} />
    </div>
  );
}

function Customers() {
  const [rows, setRows] = useState<any[] | null>(null);
  const [sel, setSel] = useState<any>(null);
  const load = () => adminApi.customers().then((r: any) => setRows(r.customers)).catch(() => {});
  useEffect(() => {
    load();
  }, []);
  const open = async (id: string) => {
    const r: any = await adminApi.customer(id);
    setSel(r.customer);
  };
  if (!rows) return <Loading />;
  return (
    <>
      <Table
        head={['Name', 'Limit', 'Used', 'Status', 'Risk', '']}
        rows={rows.map((c) => [
          c.name,
          money0(c.approvedLimit),
          money0(c.usedLimit),
          <Pill key={c.id} status={c.status} />,
          <Pill key={c.id + 'r'} status={c.risk} />,
          <button key={c.id + 'b'} onClick={() => open(c.id)} className="text-xs font-bold text-brand-orange">
            View
          </button>,
        ])}
        empty="No customers"
      />
      {sel && (
        <Modal title={sel.name} onClose={() => setSel(null)}>
          <div className="space-y-1 text-sm">
            <Row k="Email" v={sel.email} />
            <Row k="Phone" v={sel.phone ?? '—'} />
            <Row k="KYC" v={<Pill status={sel.kycStatus} />} />
            <Row k="CRIF score" v={sel.crifScore ?? '—'} />
            <Row k="Risk" v={<Pill status={sel.risk} />} />
            <Row k="Approved limit" v={money0(sel.approvedLimit)} />
            <Row k="Used" v={money0(sel.usedLimit)} />
          </div>
          {sel.plans?.length > 0 && (
            <div className="mt-3">
              <p className="mb-1 text-xs font-bold uppercase text-brand-ink/45">Active plans</p>
              {sel.plans.map((p: any) => (
                <div key={p.reference} className="flex justify-between border-b border-black/5 py-1.5 text-sm">
                  <span>{p.vendor}</span>
                  <span className="font-bold">{money0(p.amount)}</span>
                </div>
              ))}
            </div>
          )}
          <div className="mt-4 flex gap-2">
            <Button
              className="w-auto px-4"
              onClick={async () => {
                await adminApi.limitIncrease(sel.id);
                await open(sel.id);
                load();
              }}
            >
              Increase limit
            </Button>
            <Button
              variant="secondary"
              className="w-auto px-4"
              onClick={async () => {
                await adminApi.freeze(sel.id);
                await open(sel.id);
                load();
              }}
            >
              Freeze account
            </Button>
          </div>
        </Modal>
      )}
    </>
  );
}

function Merchants() {
  const [rows, setRows] = useState<any[] | null>(null);
  const load = () => adminApi.merchants().then((r: any) => setRows(r.merchants)).catch(() => {});
  useEffect(() => {
    load();
  }, []);
  if (!rows) return <Loading />;
  const setStatus = async (id: string, status: string) => {
    await adminApi.setMerchantStatus(id, status);
    load();
  };
  return (
    <Table
      head={['Store', 'Sector', 'Sales', 'Status', 'Actions']}
      rows={rows.map((m) => [
        m.name,
        m.sector,
        money0(m.sales),
        <Pill key={m.id} status={m.status} />,
        <span key={m.id + 'a'} className="flex gap-2">
          {m.status !== 'ACTIVE' && (
            <button onClick={() => setStatus(m.id, 'ACTIVE')} className="text-xs font-bold text-emerald-600">
              Approve
            </button>
          )}
          {m.status !== 'SUSPENDED' && (
            <button onClick={() => setStatus(m.id, 'SUSPENDED')} className="text-xs font-bold text-red-600">
              Suspend
            </button>
          )}
        </span>,
      ])}
      empty="No merchants"
    />
  );
}

function Payments() {
  const [d, setD] = useState<any>(null);
  useEffect(() => {
    adminApi.payments().then(setD).catch(() => {});
  }, []);
  if (!d) return <Loading />;
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4">
        <StatCard label="Collected (confirmed)" value={money0(d.collected)} tone="teal" />
        <StatCard label="Upcoming installments" value={money0(d.upcoming)} tone="orange" />
      </div>
      <Table
        head={['Reference', 'Customer', 'Vendor', 'Amount', 'Status']}
        rows={d.rows.map((r: any) => [r.reference, r.customer, r.vendor, money(r.amount), <Pill key={r.reference} status={r.status} />])}
        empty="No payments"
      />
    </div>
  );
}

function Risk() {
  const [rows, setRows] = useState<any[] | null>(null);
  useEffect(() => {
    adminApi.risk().then((r: any) => setRows(r.flagged)).catch(() => {});
  }, []);
  if (!rows) return <Loading />;
  return (
    <Table
      head={['Customer', 'Risk', 'DBR', 'Utilization']}
      rows={rows.map((r) => [r.name, <Pill key={r.id} status={r.risk} />, `${r.dbr}%`, `${r.utilization}%`])}
      empty="No elevated-risk customers 🎉"
    />
  );
}

function Kyc() {
  const [rows, setRows] = useState<any[] | null>(null);
  const load = () => adminApi.kyc().then((r: any) => setRows(r.pending)).catch(() => {});
  useEffect(() => {
    load();
  }, []);
  if (!rows) return <Loading />;
  return (
    <Table
      head={['Name', 'ID uploaded', 'AI recommendation', 'Confidence', '']}
      rows={rows.map((u) => [
        u.name,
        u.hasId ? 'Yes' : 'No',
        <Pill key={u.id} status={u.aiRecommendation === 'Approve' ? 'Approved' : 'PENDING'} />,
        `${u.aiConfidence}%`,
        <button
          key={u.id + 'b'}
          onClick={async () => {
            await adminApi.approveKyc(u.id);
            load();
          }}
          className="text-xs font-bold text-emerald-600"
        >
          Approve
        </button>,
      ])}
      empty="No pending KYC reviews"
    />
  );
}

function Disputes() {
  const [rows, setRows] = useState<any[] | null>(null);
  const load = () => adminApi.disputes().then((r: any) => setRows(r.disputes)).catch(() => {});
  useEffect(() => {
    load();
  }, []);
  if (!rows) return <Loading />;
  return (
    <Table
      head={['Customer', 'Subject', 'Status', '']}
      rows={rows.map((d) => [
        d.customerName,
        d.subject,
        <Pill key={d.id} status={d.status} />,
        d.status !== 'RESOLVED' ? (
          <button
            key={d.id + 'b'}
            onClick={async () => {
              await adminApi.resolveDispute(d.id);
              load();
            }}
            className="text-xs font-bold text-emerald-600"
          >
            Resolve
          </button>
        ) : (
          ''
        ),
      ])}
      empty="No disputes"
    />
  );
}

function Audit() {
  const [rows, setRows] = useState<any[] | null>(null);
  useEffect(() => {
    adminApi.audit().then((r: any) => setRows(r.logs)).catch(() => {});
  }, []);
  if (!rows) return <Loading />;
  return (
    <Table
      head={['Actor', 'Action', 'Target', 'When']}
      rows={rows.map((l) => [l.actor, l.action, l.target.slice(0, 10) + '…', shortDate(l.createdAt)])}
      empty="No audit entries yet"
    />
  );
}

function Row({ k, v }: { k: string; v: any }) {
  return (
    <div className="flex justify-between">
      <span className="text-brand-ink/55">{k}</span>
      <span className="font-semibold text-brand-ink">{v}</span>
    </div>
  );
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: any }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-6" onClick={onClose}>
      <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-pop" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-extrabold text-brand-ink">{title}</h2>
          <button onClick={onClose} className="grid h-8 w-8 place-items-center rounded-full hover:bg-black/5">
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Table({ head, rows, empty }: { head: string[]; rows: any[][]; empty: string }) {
  return (
    <div className="overflow-hidden rounded-2xl bg-white shadow-card">
      <div className="grid border-b border-black/5 bg-brand-cream px-4 py-2.5 text-[11px] font-bold uppercase tracking-wide text-brand-ink/45" style={{ gridTemplateColumns: `repeat(${head.length}, 1fr)` }}>
        {head.map((h, i) => (
          <span key={i}>{h}</span>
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
