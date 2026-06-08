import { createContext, useContext } from 'react';
import type { Me } from './types';

export type ScreenName =
  | 'splash'
  | 'onboarding'
  | 'register'
  | 'login'
  | 'otp'
  | 'kyc'
  | 'home'
  | 'intro'
  | 'eligibility'
  | 'checking'
  | 'result'
  | 'vendors'
  | 'stores'
  | 'scan'
  | 'payments'
  | 'profile'
  | 'planDetail'
  | 'spendingLimit'
  | 'support'
  | 'purchase'
  | 'review'
  | 'confirmation'
  | 'notifications';

export interface RouteEntry {
  name: ScreenName;
  params?: Record<string, unknown>;
}

export interface AppApi {
  me: Me | null;
  loading: boolean;
  refresh: () => Promise<void>;
  nav: (name: ScreenName, params?: Record<string, unknown>) => void;
  back: () => void;
  reset: (name: ScreenName, params?: Record<string, unknown>) => void;
  toast: (msg: string) => void;
  openDev: () => void;
  openAssistant: () => void;
  logout: () => void;
  params: Record<string, unknown>;
}

export const AppContext = createContext<AppApi | null>(null);

export function useApp(): AppApi {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within an AppContext provider');
  return ctx;
}
