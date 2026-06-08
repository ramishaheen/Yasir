import { useApp } from '../lib/store';
import { Screen } from '../components/Screen';
import { Logo } from '../components/Logo';
import { Bell, ArrowRight, Store, Scan, Calendar, HelpCircle } from '../components/icons';
import { money0, money, dayMonth } from '../lib/format';

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(' ');

function ServiceTile({ icon, label, onClick, highlight }: { icon: React.ReactNode; label: string; onClick: () => void; highlight?: boolean }) {
  return (
    <button onClick={onClick} className="flex flex-col items-center gap-2">
      <span
        className={cx(
          'grid h-16 w-16 place-items-center rounded-2xl transition active:scale-95',
          highlight ? 'bg-gradient-to-br from-brand-orange to-brand-orangeCta text-white shadow-glow' : 'bg-white text-brand-ink shadow-card',
        )}
      >
        {icon}
      </span>
      <span className="text-xs font-semibold text-brand-ink">{label}</span>
    </button>
  );
}

export function AppHome() {
  const { me, nav } = useApp();
  const facility = me?.facility;
  const upcoming = me?.upcomingPayments ?? [];
  const enterYaser = () => (facility && facility.status === 'ACTIVE' ? nav('result') : nav('intro'));

  return (
    <Screen statusTone="dark">
      <div className="px-5 pb-24">
        {/* Greeting */}
        <div className="mb-5 flex items-center gap-3">
          <div className="grid h-11 w-16 place-items-center rounded-2xl bg-white shadow-card">
            <Logo height={16} />
          </div>
          <div className="flex-1">
            <p className="text-xs text-brand-ink/50">Good morning</p>
            <p className="text-[15px] font-extrabold text-brand-ink">{me?.user.name}</p>
          </div>
          <button
            onClick={() => nav('notifications')}
            className="relative grid h-11 w-11 place-items-center rounded-full bg-white text-brand-ink shadow-card"
          >
            <Bell size={20} />
            {!!me?.unreadNotifications && (
              <span className="absolute right-2 top-2 grid h-4 min-w-4 place-items-center rounded-full bg-brand-orange px-1 text-[10px] font-bold text-white">
                {me.unreadNotifications}
              </span>
            )}
          </button>
        </div>

        {/* Yaser hero card (real facility data) */}
        <button
          onClick={enterYaser}
          className="mb-6 block w-full overflow-hidden rounded-3xl bg-gradient-to-br from-brand-ink to-brand-night p-5 text-left shadow-pop"
        >
          <div className="mb-4 flex items-center justify-between">
            <div className="inline-flex items-center rounded-xl bg-white px-3 py-1.5">
              <Logo height={18} />
            </div>
            <span className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-bold text-white/80">
              Buy Now · Pay Later
            </span>
          </div>
          {facility && facility.status === 'ACTIVE' ? (
            <>
              <p className="text-xs text-white/55">Available to spend</p>
              <p className="text-3xl font-extrabold text-white">{money0(facility.availableLimit)}</p>
              <p className="mt-1 text-xs text-white/55">of {money0(facility.approvedLimit)} approved limit</p>
            </>
          ) : facility && facility.status === 'EXPIRED' ? (
            <>
              <p className="text-lg font-extrabold text-white">Reactivate Yaser</p>
              <p className="mt-1 text-xs text-white/60">Your approval expired — a quick re-check restores it.</p>
            </>
          ) : (
            <>
              <p className="text-lg font-extrabold text-white">Split your purchases, interest-free*</p>
              <p className="mt-1 text-xs text-white/60">Activate in under a minute. *0% on 3-month plans.</p>
            </>
          )}
          <div className="mt-4 inline-flex items-center gap-1 text-sm font-bold text-brand-orange">
            {facility?.status === 'ACTIVE' ? 'Open Yaser' : facility?.status === 'EXPIRED' ? 'Reactivate' : 'Get started'}
            <ArrowRight size={16} />
          </div>
        </button>

        {/* Quick actions */}
        <p className="mb-3 text-sm font-extrabold text-brand-ink">Quick actions</p>
        <div className="grid grid-cols-4 gap-y-5">
          <ServiceTile icon={<Store size={24} />} label="Shop" onClick={() => nav('stores')} />
          <ServiceTile icon={<Scan size={24} />} label="Scan" onClick={() => nav('scan')} />
          <ServiceTile icon={<Calendar size={24} />} label="Payments" onClick={() => nav('payments')} />
          <ServiceTile icon={<HelpCircle size={24} />} label="Support" onClick={() => nav('support')} />
        </div>

        {/* Active installments */}
        {upcoming.length > 0 && (
          <>
            <div className="mb-2 mt-6 flex items-center justify-between">
              <p className="text-sm font-extrabold text-brand-ink">Active installments</p>
              <button onClick={() => nav('payments')} className="text-xs font-bold text-brand-orange">
                See all
              </button>
            </div>
            <div className="space-y-2">
              {upcoming.slice(0, 3).map((p) => (
                <button
                  key={p.transactionId}
                  onClick={() => nav('planDetail', { transactionId: p.transactionId })}
                  className="flex w-full items-center gap-3 rounded-2xl bg-white p-3 text-left shadow-card"
                >
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-cream text-lg">{p.vendorEmoji}</span>
                  <span className="flex-1">
                    <span className="block text-sm font-bold text-brand-ink">{p.vendorName}</span>
                    <span className="block text-xs text-brand-ink/50">
                      {money(p.amount)} · due {dayMonth(p.dueDate)}
                    </span>
                  </span>
                  <ArrowRight size={16} className="text-brand-ink/30" />
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </Screen>
  );
}
