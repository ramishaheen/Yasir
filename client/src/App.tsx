import { useCallback, useEffect, useMemo, useState } from 'react';
import { PhoneFrame } from './components/PhoneFrame';
import { Spinner } from './components/ui';
import { DevControls } from './components/DevControls';
import { api, getToken, setToken } from './lib/api';
import { AppContext, type RouteEntry, type ScreenName } from './lib/store';
import type { Me } from './lib/types';

import { Splash } from './screens/Splash';
import { Onboarding } from './screens/Onboarding';
import { Register } from './screens/Register';
import { Login } from './screens/Login';
import { Otp } from './screens/Otp';
import { Kyc } from './screens/Kyc';
import { AppHome } from './screens/AppHome';
import { Intro } from './screens/Intro';
import { Eligibility } from './screens/Eligibility';
import { Checking } from './screens/Checking';
import { Result } from './screens/Result';
import { Purchase } from './screens/Purchase';
import { Review } from './screens/Review';
import { Confirmation } from './screens/Confirmation';
import { Notifications } from './screens/Notifications';
import { Stores } from './screens/Stores';
import { Scan } from './screens/Scan';
import { Payments } from './screens/Payments';
import { Profile } from './screens/Profile';
import { PlanDetail } from './screens/PlanDetail';
import { SpendingLimit } from './screens/SpendingLimit';
import { Support } from './screens/Support';
import { BottomNav, TAB_SCREENS } from './components/BottomNav';
import { Assistant } from './components/Assistant';
import { Sparkles } from './components/icons';

function CurrentScreen({ name }: { name: ScreenName }) {
  switch (name) {
    case 'splash':
      return <Splash />;
    case 'onboarding':
      return <Onboarding />;
    case 'register':
      return <Register />;
    case 'login':
      return <Login />;
    case 'otp':
      return <Otp />;
    case 'kyc':
      return <Kyc />;
    case 'home':
      return <AppHome />;
    case 'intro':
      return <Intro />;
    case 'eligibility':
      return <Eligibility />;
    case 'checking':
      return <Checking />;
    case 'result':
      return <Result />;
    case 'vendors':
      return <Stores />;
    case 'purchase':
      return <Purchase />;
    case 'review':
      return <Review />;
    case 'confirmation':
      return <Confirmation />;
    case 'notifications':
      return <Notifications />;
    case 'stores':
      return <Stores />;
    case 'scan':
      return <Scan />;
    case 'payments':
      return <Payments />;
    case 'profile':
      return <Profile />;
    case 'planDetail':
      return <PlanDetail />;
    case 'spendingLimit':
      return <SpendingLimit />;
    case 'support':
      return <Support />;
  }
}

export function App() {
  const [stack, setStack] = useState<RouteEntry[]>([{ name: 'splash' }]);
  const [me, setMe] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [devOpen, setDevOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);

  const refresh = useCallback(async () => {
    try {
      setMe(await api.me());
    } catch (e) {
      console.error('Failed to load /me', e);
    }
  }, []);

  // Boot: if a token exists, resume where the user left off; else start at splash.
  useEffect(() => {
    (async () => {
      if (getToken()) {
        try {
          const m = await api.me();
          setMe(m);
          if (m.facility) setStack([{ name: 'home' }]);
          else if (m.user.kycUpToDate) setStack([{ name: 'eligibility' }]);
          else setStack([{ name: 'kyc' }]);
        } catch {
          setToken(null);
          setStack([{ name: 'splash' }]);
        }
      }
      setLoading(false);
    })();
  }, []);

  const nav = useCallback((name: ScreenName, params?: Record<string, unknown>) => {
    setStack((s) => [...s, { name, params }]);
  }, []);
  const back = useCallback(() => {
    setStack((s) => (s.length > 1 ? s.slice(0, -1) : s));
  }, []);
  const reset = useCallback((name: ScreenName, params?: Record<string, unknown>) => {
    setStack([{ name, params }]);
  }, []);
  const toast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(null), 2600);
  }, []);
  const openDev = useCallback(() => setDevOpen(true), []);
  const openAssistant = useCallback(() => setAssistantOpen(true), []);
  const logout = useCallback(() => {
    setToken(null);
    setMe(null);
    setStack([{ name: 'splash' }]);
  }, []);

  const current = stack[stack.length - 1];

  const ctx = useMemo(
    () => ({ me, loading, refresh, nav, back, reset, toast, openDev, openAssistant, logout, params: current.params ?? {} }),
    [me, loading, refresh, nav, back, reset, toast, openDev, openAssistant, logout, current.params],
  );

  return (
    <AppContext.Provider value={ctx}>
      <PhoneFrame>
        {loading ? (
          <div className="grid h-full place-items-center text-brand-orange">
            <Spinner className="h-8 w-8" />
          </div>
        ) : (
          <div key={`${current.name}-${stack.length}`} className="h-full animate-fade-up">
            <CurrentScreen name={current.name} />
          </div>
        )}

        {!loading && TAB_SCREENS.includes(current.name) && (
          <BottomNav active={current.name} onTab={(t) => reset(t)} />
        )}

        {!loading && TAB_SCREENS.includes(current.name) && !assistantOpen && (
          <button
            onClick={openAssistant}
            aria-label="Yaser Assistant"
            className="absolute bottom-[92px] right-4 z-40 grid h-12 w-12 place-items-center rounded-full bg-gradient-to-br from-brand-ink to-brand-night text-white shadow-pop active:scale-95"
          >
            <Sparkles size={22} className="text-brand-orange" />
          </button>
        )}

        {toastMsg && (
          <div className="pointer-events-none absolute bottom-28 left-1/2 z-[60] -translate-x-1/2 animate-fade-up rounded-full bg-brand-ink px-5 py-3 text-center text-sm font-semibold text-white shadow-pop">
            {toastMsg}
          </div>
        )}

        <DevControls open={devOpen} onClose={() => setDevOpen(false)} />
        <Assistant open={assistantOpen} onClose={() => setAssistantOpen(false)} />
      </PhoneFrame>
    </AppContext.Provider>
  );
}
