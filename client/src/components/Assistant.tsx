import { useEffect, useRef, useState } from 'react';
import { useApp, type ScreenName } from '../lib/store';
import { api } from '../lib/api';
import { Sparkles, X, ArrowRight, Check } from './icons';
import { Spinner } from './ui';

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(' ');

interface Msg {
  role: 'user' | 'assistant';
  text: string;
  actions?: string[];
}

const SUGGESTIONS = [
  "What's my balance?",
  'What payments are due?',
  'Increase my limit',
  'Buy 500 from Atimar over 6 months',
];

export function Assistant({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { nav, refresh, me } = useApp();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [msgs, busy]);

  const send = async (text: string) => {
    const t = text.trim();
    if (!t || busy) return;
    setInput('');
    setMsgs((m) => [...m, { role: 'user', text: t }]);
    setBusy(true);
    try {
      const r = await api.assistantCommand(t);
      setMsgs((m) => [...m, { role: 'assistant', text: r.reply.replace(/\*\*/g, ''), actions: r.actions }]);
      await refresh();
      if (r.navigate) {
        if (r.navigate.startsWith('confirmation:')) {
          nav('confirmation', { transactionId: r.navigate.slice('confirmation:'.length) });
        } else {
          nav(r.navigate as ScreenName);
        }
        window.setTimeout(onClose, 700);
      }
    } catch (e) {
      setMsgs((m) => [...m, { role: 'assistant', text: e instanceof Error ? e.message : 'Something went wrong' }]);
    } finally {
      setBusy(false);
    }
  };

  if (!open) return null;
  const firstName = (me?.user.name ?? 'there').split(' ')[0];

  return (
    <div className="absolute inset-0 z-50 flex flex-col">
      <div className="absolute inset-0 animate-fade-up bg-black/40" onClick={onClose} />
      <div className="relative mt-auto flex h-[80%] animate-fade-up flex-col overflow-hidden rounded-t-3xl bg-brand-cream">
        {/* Header */}
        <div className="flex items-center gap-2 border-b border-black/5 bg-white px-4 py-3.5">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-brand-orange to-brand-orangeCta text-white">
            <Sparkles size={18} />
          </span>
          <div className="flex-1">
            <p className="text-sm font-extrabold text-brand-ink">Yaser Assistant</p>
            <p className="text-[11px] text-brand-ink/50">Tell me what to do</p>
          </div>
          <button onClick={onClose} aria-label="Close" className="grid h-9 w-9 place-items-center rounded-full hover:bg-black/5">
            <X size={18} />
          </button>
        </div>

        {/* Conversation */}
        <div ref={scrollRef} className="no-scrollbar flex-1 space-y-3 overflow-y-auto px-4 py-4">
          {msgs.length === 0 && (
            <div className="pt-2">
              <p className="text-sm text-brand-ink/70">
                Hi {firstName} 👋 — I can act on your Yaser account. Try one of these:
              </p>
              <div className="mt-3 space-y-2">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    onClick={() => send(s)}
                    className="flex w-full items-center justify-between rounded-2xl border border-[#e7e8ec] bg-white px-4 py-3 text-left text-sm font-semibold text-brand-ink hover:border-brand-orange"
                  >
                    {s} <ArrowRight size={15} className="text-brand-ink/40" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {msgs.map((m, i) => (
            <div key={i} className={cx('flex', m.role === 'user' ? 'justify-end' : 'justify-start')}>
              <div
                className={cx(
                  'max-w-[82%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-sm',
                  m.role === 'user' ? 'bg-brand-orange text-white' : 'bg-white text-brand-ink shadow-card',
                )}
              >
                {m.text}
                {m.actions && m.actions.length > 0 && (
                  <div className="mt-2 space-y-1 border-t border-black/5 pt-2">
                    {m.actions.map((a, j) => (
                      <p key={j} className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-600">
                        <Check size={12} /> {a}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}

          {busy && (
            <div className="flex justify-start">
              <div className="rounded-2xl bg-white px-4 py-3 shadow-card">
                <Spinner className="h-4 w-4 text-brand-orange" />
              </div>
            </div>
          )}
        </div>

        {/* Input */}
        <div className="border-t border-black/5 bg-white px-3 pb-7 pt-3">
          <div className="flex items-center gap-2">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && send(input)}
              placeholder="e.g. pay my next installment"
              className="flex-1 rounded-2xl border border-[#e7e8ec] bg-brand-cream px-4 py-3 text-sm outline-none placeholder:text-brand-ink/30 focus:border-brand-orange"
            />
            <button
              onClick={() => send(input)}
              disabled={busy || !input.trim()}
              className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brand-orange text-white disabled:opacity-40"
            >
              <ArrowRight size={20} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
