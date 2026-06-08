import type {
  Me,
  Eligibility,
  Facility,
  Vendor,
  Transaction,
  QuoteResponse,
  AppNotification,
  LimitEventType,
  PaymentMethod,
} from './types';

const TOKEN_KEY = 'yaser_token';
let authToken: string | null = typeof localStorage !== 'undefined' ? localStorage.getItem(TOKEN_KEY) : null;

export function setToken(t: string | null) {
  authToken = t;
  if (typeof localStorage === 'undefined') return;
  if (t) localStorage.setItem(TOKEN_KEY, t);
  else localStorage.removeItem(TOKEN_KEY);
}
export function getToken(): string | null {
  return authToken;
}

async function req<T>(path: string, options?: RequestInit): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (authToken) headers.Authorization = `Bearer ${authToken}`;
  const res = await fetch(`/api${path}`, { headers, ...options, ...(options?.headers ? { headers: { ...headers, ...(options.headers as Record<string, string>) } } : {}) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as any)?.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  me: () => req<Me>('/me'),

  consent: () =>
    req<{ ok: boolean; consentId: string }>('/eligibility/consent', {
      method: 'POST',
      body: JSON.stringify({ accepted: true }),
    }),

  check: (consent: boolean) =>
    req<{ eligibility: Eligibility; facility: Facility | null }>('/eligibility/check', {
      method: 'POST',
      body: JSON.stringify({ consent }),
    }),

  facility: () => req<{ facility: Facility | null }>('/facility'),

  setNotificationPrefs: (prefs: Partial<Pick<Facility, 'notifyPaymentCommitment' | 'notifySalaryIncrease' | 'notifyEarlySettlement'>>) =>
    req<{ facility: Facility }>('/facility/notifications', {
      method: 'PUT',
      body: JSON.stringify(prefs),
    }),

  vendors: () => req<{ vendors: Vendor[] }>('/vendors'),

  quote: (amount: number, tenorMonths: number) =>
    req<QuoteResponse>('/transactions/quote', {
      method: 'POST',
      body: JSON.stringify({ amount, tenorMonths }),
    }),

  createTransaction: (
    vendorId: string,
    amount: number,
    tenorMonths: number,
    paymentMethod: PaymentMethod = 'SALARY_ACCOUNT',
  ) =>
    req<{ transaction: Transaction }>('/transactions', {
      method: 'POST',
      body: JSON.stringify({ vendorId, amount, tenorMonths, paymentMethod }),
    }),

  confirmTransaction: (id: string) =>
    req<{ transaction: Transaction }>(`/transactions/${id}/confirm`, { method: 'POST', body: '{}' }),

  transaction: (id: string) => req<{ transaction: Transaction }>(`/transactions/${id}`),

  transactions: () => req<{ transactions: Transaction[] }>('/transactions'),

  notifications: () => req<{ notifications: AppNotification[]; unread: number }>('/notifications'),

  readNotification: (id: string) =>
    req<{ ok: boolean }>(`/notifications/${id}/read`, { method: 'POST', body: '{}' }),

  readAllNotifications: () =>
    req<{ ok: boolean }>('/notifications/read-all', { method: 'POST', body: '{}' }),

  // Demo controls
  limitEvent: (type: LimitEventType) =>
    req<{ changed: boolean; facility: Facility }>('/dev/limit-event', {
      method: 'POST',
      body: JSON.stringify({ type }),
    }),

  expireFacility: () => req<{ facility: Facility }>('/dev/expire-facility', { method: 'POST', body: '{}' }),

  resetDemo: () => req<{ ok: boolean }>('/dev/reset', { method: 'POST', body: '{}' }),

  // Auth
  register: (fullName: string, mobile: string, email: string, password: string) =>
    req<{ userId: string; mobile: string; devOtp: string }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ fullName, mobile, email, password }),
    }),
  requestOtp: (userId: string) =>
    req<{ userId: string; mobile: string; devOtp: string }>('/auth/request-otp', {
      method: 'POST',
      body: JSON.stringify({ userId }),
    }),
  verifyOtp: (userId: string, code: string) =>
    req<{ token: string; userId: string; kycStatus: string }>('/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify({ userId, code }),
    }),
  login: (identifier: string, password: string) =>
    req<{ token: string; userId: string; kycStatus: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password }),
    }),
  submitKyc: (idNumber: string, dateOfBirth: string, address: string) =>
    req<{ ok: boolean; kycStatus: string }>('/kyc', {
      method: 'POST',
      body: JSON.stringify({ idNumber, dateOfBirth, address }),
    }),

  requestLimitIncrease: () =>
    req<{ approved: boolean; message?: string; facility: Facility }>('/facility/limit-increase-request', {
      method: 'POST',
      body: '{}',
    }),

  payNext: (id: string) =>
    req<{ transaction: Transaction }>(`/transactions/${id}/pay-next`, { method: 'POST', body: '{}' }),

  assistantCommand: (instruction: string) =>
    req<{ reply: string; actions: string[]; navigate?: string; usedAI: boolean }>('/assistant/command', {
      method: 'POST',
      body: JSON.stringify({ instruction }),
    }),
};
