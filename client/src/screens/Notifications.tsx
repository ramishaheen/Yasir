import { useEffect, useState } from 'react';
import { useApp } from '../lib/store';
import { Screen, Header } from '../components/Screen';
import { Bell, Check, TrendingUp, Clock, Receipt } from '../components/icons';
import { api } from '../lib/api';
import { timeAgo } from '../lib/format';
import type { AppNotification } from '../lib/types';

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(' ');

const ICON: Record<AppNotification['type'], { node: React.ReactNode; tone: string }> = {
  APPROVAL: { node: <Check size={18} />, tone: 'bg-emerald-100 text-emerald-700' },
  LIMIT_INCREASE: { node: <TrendingUp size={18} />, tone: 'bg-emerald-100 text-emerald-700' },
  FACILITY_EXPIRED: { node: <Clock size={18} />, tone: 'bg-orange-100 text-brand-orange' },
  INACTIVITY_WARNING: { node: <Clock size={18} />, tone: 'bg-orange-100 text-brand-orange' },
  TRANSACTION: { node: <Receipt size={18} />, tone: 'bg-[#e0f0f2] text-brand-teal' },
};

export function Notifications() {
  const { back, refresh } = useApp();
  const [items, setItems] = useState<AppNotification[]>([]);

  const load = () => api.notifications().then((r) => setItems(r.notifications)).catch(() => {});
  useEffect(() => {
    load();
  }, []);

  const markAll = async () => {
    await api.readAllNotifications();
    await load();
    await refresh();
  };

  const tap = async (n: AppNotification) => {
    if (n.read) return;
    await api.readNotification(n.id);
    setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
    await refresh();
  };

  const hasUnread = items.some((n) => !n.read);

  return (
    <Screen
      statusTone="dark"
      header={
        <Header
          title="Notifications"
          onBack={back}
          right={
            hasUnread ? (
              <button onClick={markAll} className="rounded-full px-3 py-1.5 text-xs font-bold text-brand-orange hover:bg-orange-50">
                Mark all read
              </button>
            ) : undefined
          }
        />
      }
    >
      <div className="px-5 pb-6">
        {items.length === 0 ? (
          <div className="flex flex-col items-center pt-20 text-center text-brand-ink/40">
            <Bell size={40} />
            <p className="mt-3 text-sm">No notifications yet</p>
          </div>
        ) : (
          <div className="space-y-2">
            {items.map((n) => {
              const ic = ICON[n.type] ?? ICON.TRANSACTION;
              return (
                <button
                  key={n.id}
                  onClick={() => tap(n)}
                  className={cx(
                    'flex w-full items-start gap-3 rounded-2xl p-4 text-left shadow-card transition',
                    n.read ? 'bg-white' : 'bg-orange-50/70 ring-1 ring-brand-orange/20',
                  )}
                >
                  <span className={cx('grid h-10 w-10 shrink-0 place-items-center rounded-xl', ic.tone)}>{ic.node}</span>
                  <span className="flex-1">
                    <span className="flex items-center gap-2">
                      <span className="flex-1 text-sm font-bold text-brand-ink">{n.title}</span>
                      {!n.read && <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-brand-orange" />}
                    </span>
                    <span className="mt-0.5 block text-xs leading-relaxed text-brand-ink/60">{n.body}</span>
                    <span className="mt-1 block text-[11px] text-brand-ink/40">{timeAgo(n.createdAt)}</span>
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </Screen>
  );
}
