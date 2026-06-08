import { useApp } from '../lib/store';
import { Screen, Header } from '../components/Screen';
import { ChevronRight, HelpCircle } from '../components/icons';

const FAQS = ['How installments work', 'I have a payment issue', 'Request a refund', 'Late payment & fees', 'Account verification'];

export function Support() {
  const { back, toast } = useApp();

  return (
    <Screen statusTone="dark" header={<Header title="Help & support" onBack={back} />}>
      <div className="px-5 pb-6">
        <input
          placeholder="Search help topics…"
          onFocus={() => toast('Help search — coming soon')}
          className="w-full rounded-2xl border border-[#e7e8ec] bg-white px-4 py-3 text-sm outline-none placeholder:text-brand-ink/30 focus:border-brand-orange"
        />

        <p className="mb-2 mt-5 text-sm font-extrabold text-brand-ink">Common questions</p>
        <div className="overflow-hidden rounded-2xl bg-white shadow-card">
          {FAQS.map((q, i) => (
            <button
              key={q}
              onClick={() => toast('Article opening — coming soon')}
              className={'flex w-full items-center gap-3 px-4 py-3.5 text-left ' + (i > 0 ? 'border-t border-black/5' : '')}
            >
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-cream text-brand-teal">
                <HelpCircle size={16} />
              </span>
              <span className="flex-1 text-sm font-semibold text-brand-ink">{q}</span>
              <ChevronRight size={16} className="text-brand-ink/30" />
            </button>
          ))}
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3">
          <button
            onClick={() => toast('Live chat — coming soon')}
            className="rounded-2xl bg-brand-ink py-4 text-sm font-bold text-white"
          >
            Chat with us
          </button>
          <button
            onClick={() => toast('Calling +962 6 500 0000…')}
            className="rounded-2xl border border-[#e7e8ec] bg-white py-4 text-sm font-bold text-brand-ink shadow-card"
          >
            Call support
          </button>
        </div>
      </div>
    </Screen>
  );
}
