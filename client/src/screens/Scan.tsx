import { useEffect, useState } from 'react';
import { useApp } from '../lib/store';
import { Screen, Header } from '../components/Screen';
import { Button } from '../components/ui';
import { api } from '../lib/api';
import type { Vendor } from '../lib/types';

export function Scan() {
  const { nav, toast } = useApp();
  const [vendors, setVendors] = useState<Vendor[]>([]);

  useEffect(() => {
    api.vendors().then((r) => setVendors(r.vendors)).catch(() => {});
  }, []);

  const simulate = () => {
    if (!vendors.length) {
      toast('Loading stores…');
      return;
    }
    const v = vendors[Math.floor(Math.random() * vendors.length)];
    nav('purchase', { vendor: v });
  };

  return (
    <Screen statusTone="dark" header={<Header title="Scan to pay" />}>
      <div className="flex flex-col items-center px-6 pb-24">
        <p className="mb-6 text-center text-sm text-brand-ink/60">
          Point your camera at a Yaser QR code at checkout to pay in installments.
        </p>

        {/* Viewfinder */}
        <div className="relative h-64 w-64 overflow-hidden rounded-3xl bg-brand-ink">
          <div className="absolute left-4 top-4 h-8 w-8 rounded-tl-xl border-l-4 border-t-4 border-brand-orange" />
          <div className="absolute right-4 top-4 h-8 w-8 rounded-tr-xl border-r-4 border-t-4 border-brand-orange" />
          <div className="absolute bottom-4 left-4 h-8 w-8 rounded-bl-xl border-b-4 border-l-4 border-brand-orange" />
          <div className="absolute bottom-4 right-4 h-8 w-8 rounded-br-xl border-b-4 border-r-4 border-brand-orange" />
          <div className="absolute inset-x-6 top-1/2 h-0.5 animate-pulse bg-brand-orange shadow-glow" />
          <div className="grid h-full w-full place-items-center text-5xl opacity-30">▦</div>
        </div>

        <div className="mt-8 w-full">
          <Button onClick={simulate}>Simulate scan</Button>
        </div>
        <p className="mt-3 text-center text-[11px] text-brand-ink/40">
          Live camera scanning is disabled in this web prototype — tap “Simulate scan” to continue to checkout.
        </p>
      </div>
    </Screen>
  );
}
