// API clients for the Merchant and Admin desktop portals. Each keeps its own
// bearer token (separate from the customer app's token).

function makeClient(base: string, tokenKey: string) {
  let token: string | null = typeof localStorage !== 'undefined' ? localStorage.getItem(tokenKey) : null;
  const setToken = (t: string | null) => {
    token = t;
    if (typeof localStorage === 'undefined') return;
    if (t) localStorage.setItem(tokenKey, t);
    else localStorage.removeItem(tokenKey);
  };
  const getToken = () => token;
  async function req<T = any>(path: string, options?: RequestInit): Promise<T> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(`${base}${path}`, { ...options, headers: { ...headers, ...(options?.headers as any) } });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error((data as any)?.error || `Request failed (${res.status})`);
    return data as T;
  }
  return { setToken, getToken, req };
}

const m = makeClient('/api/merchant', 'yaser_merchant_token');
export const setMerchantToken = m.setToken;
export const getMerchantToken = m.getToken;
export const merchantApi = {
  login: (email: string, password: string) =>
    m.req<{ token: string; name: string }>('/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  me: () => m.req('/me'),
  dashboard: () => m.req('/dashboard'),
  orders: () => m.req('/orders'),
  links: () => m.req('/payment-links'),
  createLink: (body: { customerName: string; customerMobile: string; productName: string; amount: number; plans: number[] }) =>
    m.req('/payment-links', { method: 'POST', body: JSON.stringify(body) }),
  settlements: () => m.req('/settlements'),
  analytics: () => m.req('/analytics'),
};

const a = makeClient('/api/admin', 'yaser_admin_token');
export const setAdminToken = a.setToken;
export const getAdminToken = a.getToken;
export const adminApi = {
  login: (email: string, password: string) =>
    a.req<{ token: string; name: string }>('/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  overview: () => a.req('/overview'),
  customers: () => a.req('/customers'),
  customer: (id: string) => a.req(`/customers/${id}`),
  freeze: (id: string) => a.req(`/customers/${id}/freeze`, { method: 'POST', body: '{}' }),
  limitIncrease: (id: string) => a.req(`/customers/${id}/limit-increase`, { method: 'POST', body: '{}' }),
  merchants: () => a.req('/merchants'),
  setMerchantStatus: (id: string, status: string) =>
    a.req(`/merchants/${id}/status`, { method: 'POST', body: JSON.stringify({ status }) }),
  payments: () => a.req('/payments'),
  risk: () => a.req('/risk'),
  kyc: () => a.req('/kyc'),
  approveKyc: (id: string) => a.req(`/kyc/${id}/approve`, { method: 'POST', body: '{}' }),
  disputes: () => a.req('/disputes'),
  resolveDispute: (id: string) => a.req(`/disputes/${id}/resolve`, { method: 'POST', body: '{}' }),
  audit: () => a.req('/audit'),
};
