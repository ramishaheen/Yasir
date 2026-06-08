import { useState } from 'react';
import { useApp } from '../lib/store';
import { Screen, Header } from '../components/Screen';
import { Button } from '../components/ui';
import { Check } from '../components/icons';
import { api } from '../lib/api';
import { money, money0 } from '../lib/format';

const TIPS = ['Pay your installments on time', 'Complete your full profile', 'Add salary proof', 'Keep an active payment history'];

export function SpendingLimit() {
  const { me, back, refresh, toast } = useApp();
  const f = me?.facility;
  const [busy, setBusy] = useState(false);

  const used = f ? f.approvedLimit - f.availableLimit : 0;

  const request = async () => {
    setBusy(true);
    try {
      const r = await api.requestLimitIncrease();
      await refresh();
      toast(r.approved ? `Limit increased to ${money0(r.facility.approvedLimit)}` : r.message || 'Request submitted');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Request failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen
      statusTone="dark"
      header={<Header title="Spending limit" onBack={back} />}
      footer={
        f?.status === 'ACTIVE' ? (
          <Button disabled={busy} onClick={request}>
            {busy ? 'Submitting…' : 'Request limit increase'}
          </Button>
        ) : undefined
      }
    >
      <div className="px-5 pb-6">
        {f ? (
          <>
            <div className="rounded-3xl bg-gradient-to-br from-brand-ink to-brand-night p-5 text-white shadow-pop">
              <p className="text-xs text-white/55">Available limit</p>
              <p className="text-3xl font-extrabold">{money0(f.availableLimit)}</p>
              <div className="mt-4 grid grid-cols-2 gap-3 border-t border-white/15 pt-3 text-sm">
                <div>
                  <p className="text-white/55">Total limit</p>
                  <p className="font-extrabold">{money0(f.approvedLimit)}</p>
                </div>
                <div>
                  <p className="text-white/55">Used</p>
                  <p className="font-extrabold">{money(used)}</p>
                </div>
              </div>
            </div>

            <p className="mb-2 mt-5 text-sm font-extrabold text-brand-ink">How to increase your limit</p>
            <div className="space-y-2">
              {TIPS.map((t) => (
                <div key={t} className="flex items-center gap-3 rounded-2xl bg-white p-3.5 shadow-card">
                  <span className="grid h-7 w-7 place-items-center rounded-full bg-emerald-100 text-emerald-700">
                    <Check size={16} />
                  </span>
                  <span className="text-sm text-brand-ink">{t}</span>
                </div>
              ))}
            </div>
          </>
        ) : (
          <p className="pt-10 text-center text-sm text-brand-ink/55">Activate Yaser to see your spending limit.</p>
        )}
      </div>
    </Screen>
  );
}
