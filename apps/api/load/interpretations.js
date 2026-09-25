// k6: 50 people tell a dream at the same moment and wait on the Analysis
// screen (polling /status like the app's fallback) until it is ready.
import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter, Trend } from 'k6/metrics';

const BASE = __ENV.BASE_URL || 'http://host.docker.internal:3100';
const users = JSON.parse(open(__ENV.USERS || '/load/users.json'));
const toReady = new Trend('dream_to_ready', true);
const failed = new Counter('dreams_failed');

export const options = {
  scenarios: {
    interpret: {
      executor: 'per-vu-iterations',
      vus: Number(__ENV.VUS || 50),
      iterations: 1,
      maxDuration: '3m',
    },
  },
  thresholds: { dreams_failed: ['count==0'], http_req_failed: ['rate<0.01'] },
};

export default function () {
  const user = users[__VU - 1];
  const params = {
    headers: { Authorization: `Bearer ${user.accessToken}`, 'Content-Type': 'application/json' },
  };
  const started = Date.now();
  const created = http.post(
    `${BASE}/v1/dreams`,
    JSON.stringify({
      clientId: `load-${__VU}-${Date.now()}`,
      text: 'I was climbing endless stairs in an old house by the sea while someone called my name.',
    }),
    params,
  );
  if (!check(created, { 'dream created': (r) => r.status === 201 })) {
    failed.add(1);
    return;
  }
  const id = created.json('id');
  let status = 'analyzing';
  for (let i = 0; i < 240 && status === 'analyzing'; i++) {
    sleep(0.5);
    status = http.get(`${BASE}/v1/dreams/${id}/status`, params).json('status');
  }
  if (status === 'ready') toReady.add(Date.now() - started);
  else failed.add(1);
}
