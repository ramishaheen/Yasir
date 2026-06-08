// Stress test — push beyond expected load to find the breaking point.
// Optional / on demand. Run: k6 run tests/k6/stress.js
import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE = __ENV.BASE_URL || 'http://localhost:4000/api';
const TENORS = [3, 6, 9, 12];

export const options = {
  stages: [
    { duration: '30s', target: 30 },
    { duration: '1m', target: 60 },
    { duration: '1m', target: 100 },
    { duration: '30s', target: 0 },
  ],
  thresholds: {
    // Looser at stress — we are deliberately probing limits.
    http_req_failed: ['rate<0.05'],
    http_req_duration: ['p(95)<1500'],
  },
};

const JSON_HEADERS = { headers: { 'Content-Type': 'application/json' } };

export default function () {
  check(http.get(`${BASE}/me`), { 'me 200': (r) => r.status === 200 });
  const amount = 100 + Math.floor(Math.random() * 900);
  const tenorMonths = TENORS[Math.floor(Math.random() * TENORS.length)];
  const res = http.post(`${BASE}/transactions/quote`, JSON.stringify({ amount, tenorMonths }), JSON_HEADERS);
  check(res, { 'quote 200': (r) => r.status === 200 });
  sleep(0.3);
}
