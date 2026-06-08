// Smoke test — 1 VU, sanity-check the core endpoints respond under no load.
// Run: k6 run tests/k6/smoke.js
import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE = __ENV.BASE_URL || 'http://localhost:4000/api';

export const options = {
  vus: 1,
  duration: '30s',
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<500'],
  },
};

export default function () {
  const health = http.get(`${BASE}/health`);
  check(health, {
    'health 200': (r) => r.status === 200,
    'service ok': (r) => r.json('ok') === true,
  });

  const me = http.get(`${BASE}/me`);
  check(me, {
    'me 200': (r) => r.status === 200,
    'has user': (r) => !!r.json('user.name'),
  });

  const vendors = http.get(`${BASE}/vendors`);
  check(vendors, {
    'vendors 200': (r) => r.status === 200,
    'vendors listed': (r) => (r.json().vendors || []).length > 0,
  });

  sleep(1);
}
