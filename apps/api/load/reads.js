// k6: 200 requests a second of what the app reads most - the journal, a
// dream, the week, the library, the subscription - spread over many people.
import http from 'k6/http';
import { check } from 'k6';
import exec from 'k6/execution';

const BASE = __ENV.BASE_URL || 'http://host.docker.internal:3100';
const users = JSON.parse(open(__ENV.USERS || '/load/users.json'));

export const options = {
  scenarios: {
    reads: {
      executor: 'constant-arrival-rate',
      rate: Number(__ENV.RPS || 200),
      timeUnit: '1s',
      duration: __ENV.DURATION || '60s',
      preAllocatedVUs: 100,
      maxVUs: 300,
    },
  },
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<300'],
    // Per route, so the summary shows which one is slow.
    'http_req_duration{name:/v1/dreams}': ['p(95)<300'],
    'http_req_duration{name:/v1/dreams/:id}': ['p(95)<300'],
    'http_req_duration{name:/v1/insights/week}': ['p(95)<300'],
    'http_req_duration{name:/v1/library/symbols}': ['p(95)<300'],
    'http_req_duration{name:/v1/subscription}': ['p(95)<300'],
  },
};

export default function () {
  // The iteration across all VUs (__ITER counts per VU): spreads people evenly,
  // and each person's route varies.
  const n = exec.scenario.iterationInTest;
  const user = users[n % users.length];
  const params = { headers: { Authorization: `Bearer ${user.accessToken}` }, tags: {} };
  const pick = Math.floor(n / users.length) % 20;
  let path;
  if (pick < 8) path = '/v1/dreams';
  else if (pick < 13) path = `/v1/dreams/${user.dreamIds[n % user.dreamIds.length]}`;
  else if (pick < 16) path = '/v1/insights/week';
  else if (pick < 18) path = '/v1/library/symbols?category=popular';
  else path = '/v1/subscription';
  params.tags.name = path.replace(/[0-9a-f-]{36}/, ':id').replace(/\?.*/, '');
  const res = http.get(`${BASE}${path}`, params);
  check(res, { 'status 200': (r) => r.status === 200 });
}
