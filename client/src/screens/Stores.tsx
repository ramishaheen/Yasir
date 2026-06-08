import { useEffect, useState } from 'react';
import { useApp } from '../lib/store';
import { Screen, Header } from '../components/Screen';
import { api } from '../lib/api';
import { money0 } from '../lib/format';
import type { Vendor } from '../lib/types';

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(' ');

export function Stores() {
  const { me, nav } = useApp();
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<string | null>(null);
  const avail = me?.facility?.availableLimit ?? 0;

  useEffect(() => {
    api.vendors().then((r) => setVendors(r.vendors)).catch(() => {});
  }, []);

  const cats = Array.from(new Set(vendors.map((v) => v.category)));
  const filtered = vendors.filter(
    (v) => (!cat || v.category === cat) && (!q || `${v.name} ${v.category}`.toLowerCase().includes(q.toLowerCase())),
  );

  return (
    <Screen statusTone="dark" header={<Header title="Stores" />}>
      <div className="px-5 pb-24">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search stores, categories…"
          className="w-full rounded-2xl border border-[#e7e8ec] bg-white px-4 py-3 text-sm outline-none placeholder:text-brand-ink/30 focus:border-brand-orange"
        />

        <div className="no-scrollbar -mx-5 mt-3 flex gap-2 overflow-x-auto px-5">
          <Chip label="All" on={!cat} onClick={() => setCat(null)} />
          {cats.map((c) => (
            <Chip key={c} label={c} on={cat === c} onClick={() => setCat(cat === c ? null : c)} />
          ))}
        </div>

        <p className="mb-2 mt-4 text-xs font-semibold text-brand-ink/45">Available to spend {money0(avail)}</p>

        <div className="grid grid-cols-2 gap-3">
          {filtered.map((v) => (
            <button
              key={v.id}
              onClick={() => nav('purchase', { vendor: v })}
              className="rounded-2xl bg-white p-4 text-left shadow-card transition active:scale-[0.98]"
            >
              <span className="mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-brand-cream text-2xl">{v.emoji}</span>
              <p className="text-sm font-extrabold leading-tight text-brand-ink">{v.name}</p>
              <p className="mt-0.5 text-xs text-brand-ink/50">{v.category}</p>
              <p className="mt-1 text-[11px] font-bold text-brand-orange">Up to 12 months</p>
            </button>
          ))}
        </div>
      </div>
    </Screen>
  );
}

function Chip({ label, on, onClick }: { label: string; on: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={cx(
        'shrink-0 rounded-full px-4 py-2 text-xs font-bold transition',
        on ? 'bg-brand-orange text-white' : 'bg-white text-brand-ink shadow-card',
      )}
    >
      {label}
    </button>
  );
}
