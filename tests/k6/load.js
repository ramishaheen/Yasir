// Load test — ramp to expected production concurrency and hold.
// Run: k6 run tests/k6/load.js   (override hold with -e HOLD=5m)
import http from 'k6/http';
import { check, sleep, group } from 'k6';

const BASE = __ENV.BASE_URL || 'http://localhost:4000/api';
const TENORS = [3, 6, 9, 12];

export const options = {
  stages: [
    { duration: '30s', target: 20 }, // ramp up
    { duration: __ENV.HOLD || '1m', target: 20 }, // hold (use -e HOLD=5m for the full soak)
    { duration: '20s', target: 0 }, // ramp down
  ],
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<500'],
  },
};

const JSON_HEADERS = { headers: { 'Content-Type': 'application/json' } };

export default function () {
  group('browse', () => {
    check(http.get(`${BASE}/me`), { 'me 200': (r) => r.status === 200 });
    check(http.get(`${BASE}/vendors`), { 'vendors 200': (r) => r.status === 200 });
    check(http.get(`${BASE}/facility`), { 'facility 200': (r) => r.status === 200 });
    check(http.get(`${BASE}/notifications`), { 'notifications 200': (r) => r.status === 200 });
  });

  group('quote', () => {
    const amount = 100 + Math.floor(Math.random() * 900);
    const tenorMonths = TENORS[Math.floor(Math.random() * TENORS.length)];
    const res = http.post(`${BASE}/transactions/quote`, JSON.stringify({ amount, tenorMonths }), JSON_HEADERS);
    check(res, {
      'quote 200': (r) => r.status === 200,
      'monthly > 0': (r) => r.json('quote.monthlyInstallment') > 0,
    });
  });

  sleep(Math.random() + 0.5);
}
