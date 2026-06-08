import { useEffect, useRef, useState } from 'react';
import { Check } from './icons';

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(' ');

type Phase = 'idle' | 'scanning' | 'done';

const STEPS = [
  'Center your face in the circle',
  'Slowly turn your head to the right',
  'Now slowly to the left',
  'Move your head in a full circle',
  'Hold still…',
];

/**
 * Round liveness selfie capture. Uses the device camera when available
 * (secure context only — getUserMedia is blocked over plain http on a phone),
 * otherwise runs the same animated face-movement scan without a live preview.
 */
export function SelfieCapture({ done, onComplete }: { done: boolean; onComplete: () => void }) {
  const [phase, setPhase] = useState<Phase>(done ? 'done' : 'idle');
  const [progress, setProgress] = useState(0);
  const [step, setStep] = useState(0);
  const [cameraOn, setCameraOn] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopStream = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraOn(false);
  };
  useEffect(() => () => stopStream(), []);

  const start = async () => {
    setPhase('scanning');
    setProgress(0);
    setStep(0);
    try {
      if (navigator.mediaDevices?.getUserMedia) {
        const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
        streamRef.current = s;
        setCameraOn(true);
        if (videoRef.current) {
          videoRef.current.srcObject = s;
          await videoRef.current.play().catch(() => {});
        }
      }
    } catch {
      /* no camera (e.g. http on phone) — fall back to the animated scan */
    }
    const startT = performance.now();
    const DURATION = 4200;
    const tick = () => {
      const p = Math.min(1, (performance.now() - startT) / DURATION);
      setProgress(p);
      setStep(Math.min(STEPS.length - 1, Math.floor(p * STEPS.length)));
      if (p < 1) requestAnimationFrame(tick);
      else {
        stopStream();
        setPhase('done');
        onComplete();
      }
    };
    requestAnimationFrame(tick);
  };

  const deg = Math.round(progress * 360);

  return (
    <div className="flex flex-col items-center">
      <div className="relative h-52 w-52">
        {/* progress ring */}
        <div
          className="absolute inset-0 rounded-full"
          style={{ background: `conic-gradient(#FA6428 ${deg}deg, #e7e8ec ${deg}deg)` }}
        />
        {/* inner circle: live video / placeholder */}
        <div className="absolute inset-[7px] overflow-hidden rounded-full bg-brand-ink">
          <video
            ref={videoRef}
            muted
            playsInline
            className={cx('h-full w-full object-cover [transform:scaleX(-1)]', !cameraOn && 'hidden')}
          />
          {!cameraOn && (
            <div className="grid h-full w-full place-items-center text-7xl text-white/80">
              <span className={phase === 'scanning' ? 'animate-pulse' : ''}>🙂</span>
            </div>
          )}
          {phase === 'done' && (
            <div className="absolute inset-0 grid place-items-center bg-emerald-500/90 text-white animate-scale-in">
              <Check size={64} />
            </div>
          )}
        </div>
        {/* rotating tracker dot during scan */}
        {phase === 'scanning' && (
          <div className="absolute inset-0 animate-spin" style={{ animationDuration: '1.4s' }}>
            <span className="absolute left-1/2 top-[-2px] h-3.5 w-3.5 -translate-x-1/2 rounded-full bg-brand-orange shadow-glow" />
          </div>
        )}
      </div>

      <p className="mt-4 h-5 text-center text-sm font-semibold text-brand-ink">
        {phase === 'idle' && 'Position your face, then start the scan'}
        {phase === 'scanning' && STEPS[step]}
        {phase === 'done' && 'Face captured ✓'}
      </p>

      {phase === 'idle' && (
        <button onClick={start} className="mt-3 rounded-2xl bg-brand-ink px-6 py-2.5 text-sm font-bold text-white active:scale-95">
          Start face scan
        </button>
      )}
      {phase === 'scanning' && <p className="mt-1 text-xs font-bold text-brand-orange">{Math.round(progress * 100)}%</p>}
    </div>
  );
}
