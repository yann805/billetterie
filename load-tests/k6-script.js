// ============================================================================
//  k6 load test — Billetterie platform (SRS §17: 5000 concurrent users,
//  50000 purchase attempts, no oversale).
//
//  Run:
//    k6 run load-tests/k6-script.js
//
//  Prerequisites:
//    - Backend running and seeded
//    - At least one event with status 'sales_open' and an available seat plan
//
//  Environment variables (override defaults):
//    BASE_URL (default http://localhost:5000)
//    EVENT_ID (auto-detected if not set)
//    VUS       (default 500 — ramp to 5000)
//    MAX_ITER  (default 50000)
// ============================================================================
import http from 'k6/http';
import { check, sleep, group } from 'k6';
import { Counter, Trend, Rate } from 'k6/metrics';

const BASE_URL = __ENV.BASE_URL || 'http://localhost:5000';
const TARGET_VUS = parseInt(__ENV.VUS || '500');
const MAX_ITER = parseInt(__ENV.MAX_ITER || '50000');

// Custom metrics
export const purchaseAttempts = new Counter('purchase_attempts');
export const successfulPurchases = new Counter('successful_purchases');
export const oversaleBlocked = new Counter('oversale_blocked');
export const queueJoins = new Counter('queue_joins');
export const purchaseDuration = new Trend('purchase_duration_ms');
export const errorRate = new Rate('errors');

export const options = {
  scenarios: {
    browse_load: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '1m', target: TARGET_VUS },
        { duration: '5m', target: TARGET_VUS },
        { duration: '1m', target: 0 },
      ],
      exec: 'browseScenario',
    },
    purchase_load: {
      executor: 'shared-iterations',
      vus: TARGET_VUS,
      iterations: MAX_ITER,
      maxDuration: '10m',
      exec: 'purchaseScenario',
    },
  },
  thresholds: {
    http_req_duration: ['p(95)<2000'],
    http_req_failed: ['rate<0.05'],
    errors: ['rate<0.10'],
  },
};

let cachedToken = null;
let cachedEventId = null;

export function setup() {
  // Fetch featured events to pick a target
  const res = http.get(`${BASE_URL}/api/events/featured`);
  const events = res.json();
  const list = Array.isArray(events) ? events : (events.data || []);
  const eventId = __ENV.EVENT_ID || (list.length > 0 ? list[0].id : null);
  console.log(`Target event: ${eventId}`);
  return { eventId };
}

// ---- Browse scenario (public traffic) ------------------------------------
export function browseScenario() {
  group('Browse events', () => {
    const res1 = http.get(`${BASE_URL}/api/events?page=1&limit=12`);
    check(res1, { 'list 200': (r) => r.status === 200 });

    const res2 = http.get(`${BASE_URL}/api/events/featured`);
    check(res2, { 'featured 200': (r) => r.status === 200 });

    sleep(Math.random() * 2);
  });
}

// ---- Purchase scenario (auth + reserve + pay) ----------------------------
export function purchaseScenario(data) {
  const { eventId } = data;
  if (!eventId) {
    console.warn('No event id — skipping');
    return;
  }

  purchaseAttempts.add(1);
  const start = Date.now();

  // 1. Register a unique customer
  const email = `loadtest+${Date.now()}+${Math.random().toString(36).slice(2, 8)}@billetterie.test`;
  const regRes = http.post(
    `${BASE_URL}/api/auth/register`,
    JSON.stringify({
      firstName: 'Load',
      lastName: 'Test',
      email,
      password: 'LoadTest123!',
    }),
    { headers: { 'Content-Type': 'application/json' } },
  );

  const okReg = check(regRes, { 'register ok': (r) => r.status === 201 });
  if (!okReg) {
    errorRate.add(1);
    return;
  }
  const token = regRes.json('data.token');
  if (!token) {
    errorRate.add(1);
    return;
  }
  const authHeaders = { headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` } };

  // 2. Join queue
  const queueRes = http.post(`${BASE_URL}/api/queue/join`, JSON.stringify({ eventId }), authHeaders);
  if (queueRes.status === 200 || queueRes.status === 201) queueJoins.add(1);

  // 3. Fetch seat plan
  const seatsRes = http.get(`${BASE_URL}/api/events/${eventId}/seats`, authHeaders);
  if (seatsRes.status !== 200) {
    errorRate.add(1);
    return;
  }
  const seatsBody = seatsRes.json();
  const allSeats = [];
  const rows = seatsBody.data?.rows || seatsBody.rows || [];
  for (const row of rows) {
    for (const s of row.seats) {
      if (s.status === 'available') allSeats.push(s.id);
    }
  }
  if (allSeats.length === 0) {
    // No available seats — expected when load is very high; not an error
    return;
  }
  const seatId = allSeats[Math.floor(Math.random() * Math.min(allSeats.length, 50))];

  // 4. Create reservation (the critical concurrency point)
  const resRes = http.post(
    `${BASE_URL}/api/reservations`,
    JSON.stringify({ eventId, seatIds: [seatId] }),
    authHeaders,
  );

  if (resRes.status === 201) {
    const reservationCode = resRes.json('data.reservationCode');
    // 5. Initiate + confirm payment
    const payRes = http.post(
      `${BASE_URL}/api/payments/initiate`,
      JSON.stringify({ reservationCode }),
      authHeaders,
    );
    if (payRes.status === 200) {
      const paymentRef = payRes.json('data.paymentRef');
      const confRes = http.post(
        `${BASE_URL}/api/payments/confirm`,
        JSON.stringify({ paymentRef, otp: '0000' }),
        authHeaders,
      );
      if (confRes.status === 200) {
        successfulPurchases.add(1);
        purchaseDuration.add(Date.now() - start);
      } else {
        errorRate.add(1);
      }
    }
  } else if (resRes.status === 409) {
    // Conflict — seat taken by another user: expected under high concurrency
    oversaleBlocked.add(1);
  } else {
    errorRate.add(1);
  }
}
