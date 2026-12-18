const request = require('supertest');
const app = require('../src/app');
const { sequelize, User, Booking } = require('../src/models');
const { createUser } = require('../src/services/auth.service');

let adminToken, providerToken, customerToken, customer2Token;
let provider, customer, service;
let day; // a future date string whose weekday we give 09:00-17:00 availability

const login = async (email, password) =>
  (await request(app).post('/auth/login').send({ email, password })).body.token;
const auth = (token) => ({ Authorization: `Bearer ${token}` });
const at = (hhmm) => `${day}T${hhmm}:00.000Z`;
const book = (token, startAt, extra = {}) =>
  request(app).post('/bookings').set(auth(token)).send({ providerId: provider.id, serviceId: service.id, startAt, ...extra });

beforeAll(async () => {
  await createUser({ name: 'Admin', email: 'admin@test.com', password: 'password123' }, 'admin');
  provider = await createUser({ name: 'Dr Ade', email: 'dr@test.com', password: 'password123' }, 'provider');
  customer = await createUser({ name: 'Cust One', email: 'c1@test.com', password: 'password123' }, 'customer');
  await createUser({ name: 'Cust Two', email: 'c2@test.com', password: 'password123' }, 'customer');

  adminToken = await login('admin@test.com', 'password123');
  providerToken = await login('dr@test.com', 'password123');
  customerToken = await login('c1@test.com', 'password123');
  customer2Token = await login('c2@test.com', 'password123');

  const d = new Date(Date.now() + 3 * 24 * 3600 * 1000); // 3 days from now
  day = d.toISOString().slice(0, 10);
  const res = await request(app)
    .put(`/providers/${provider.id}/availability`)
    .set(auth(providerToken))
    .send({ availability: [{ dayOfWeek: d.getUTCDay(), startTime: '09:00', endTime: '17:00' }] });
  expect(res.status).toBe(200);

  const s = await request(app)
    .post('/services')
    .set(auth(providerToken))
    .send({ name: 'Consultation', durationMinutes: 60, price: 5000 });
  service = s.body;
});

afterAll(() => sequelize.close());

describe('auth and roles', () => {
  test('register creates a customer and rejects duplicate emails', async () => {
    const ok = await request(app).post('/auth/register').send({ name: 'New', email: 'new@test.com', password: 'password123', role: 'admin' });
    expect(ok.status).toBe(201);
    expect(ok.body.user.role).toBe('customer'); // role in body is ignored
    const dup = await request(app).post('/auth/register').send({ name: 'New', email: 'new@test.com', password: 'password123' });
    expect(dup.status).toBe(409);
  });

  test('401 without token, 403 for wrong role, 400 for bad input', async () => {
    expect((await request(app).get('/services')).status).toBe(401);
    const forbidden = await request(app).post('/services').set(auth(customerToken)).send({ name: 'X', durationMinutes: 30, price: 1 });
    expect(forbidden.status).toBe(403);
    const bad = await request(app).post('/auth/login').send({ email: 'not-an-email' });
    expect(bad.status).toBe(400);
    expect(bad.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('business rules', () => {
  test('rule 4: server calculates endAt and ignores the one in the body', async () => {
    const res = await book(customerToken, at('09:00'), { endAt: at('15:00') });
    expect(res.status).toBe(201);
    expect(new Date(res.body.endAt).toISOString()).toBe(at('10:00'));
    expect(res.body.status).toBe('pending');
  });

  test('rule 1: overlapping booking is rejected, including one that surrounds another', async () => {
    const overlap = await book(customer2Token, at('09:30')); // overlaps 09:00-10:00
    expect(overlap.status).toBe(409);

    expect((await book(customerToken, at('12:00'))).status).toBe(201); // 12:00-13:00
    // A 3-hour service would surround 12:00-13:00 -> create it and try 11:30
    const long = await request(app).post('/services').set(auth(providerToken)).send({ name: 'Long', durationMinutes: 180, price: 1 });
    const surround = await request(app).post('/bookings').set(auth(customer2Token))
      .send({ providerId: provider.id, serviceId: long.body.id, startAt: at('11:00') }); // 11:00-14:00
    expect(surround.status).toBe(409);
  });

  test('rule 2: outside availability is rejected', async () => {
    expect((await book(customerToken, at('07:00'))).status).toBe(400);
    expect((await book(customerToken, at('16:30'))).status).toBe(400); // would end 17:30
  });

  test('rule 3: booking in the past is rejected', async () => {
    const res = await book(customerToken, '2020-01-06T10:00:00.000Z');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('BOOKING_IN_PAST');
  });

  test('rule 8: booked times do not appear in free slots', async () => {
    const res = await request(app)
      .get(`/providers/${provider.id}/slots?date=${day}&serviceId=${service.id}`)
      .set(auth(customerToken));
    expect(res.status).toBe(200);
    const starts = res.body.slots.map((s) => s.startAt);
    expect(starts).not.toContain(at('09:00'));
    expect(starts).not.toContain(at('12:00'));
    expect(starts).toContain(at('10:00'));
  });

  test('rules 6 and 7: status flow and provider ownership', async () => {
    const created = await book(customerToken, at('14:00'));
    const id = created.body.id;

    // customer cannot change status (role check)
    expect((await request(app).patch(`/bookings/${id}/status`).set(auth(customerToken)).send({ status: 'confirmed' })).status).toBe(403);

    // another provider cannot touch it
    const other = await createUser({ name: 'Dr Other', email: 'other@test.com', password: 'password123' }, 'provider');
    const otherToken = await login('other@test.com', 'password123');
    expect(other.id).not.toBe(provider.id);
    expect((await request(app).patch(`/bookings/${id}/status`).set(auth(otherToken)).send({ status: 'confirmed' })).status).toBe(403);

    // pending -> completed is not allowed
    expect((await request(app).patch(`/bookings/${id}/status`).set(auth(providerToken)).send({ status: 'completed' })).status).toBe(409);
    // pending -> confirmed -> completed is allowed
    expect((await request(app).patch(`/bookings/${id}/status`).set(auth(providerToken)).send({ status: 'confirmed' })).status).toBe(200);
    expect((await request(app).patch(`/bookings/${id}/status`).set(auth(providerToken)).send({ status: 'completed' })).status).toBe(200);
    // completed -> anything is rejected
    expect((await request(app).patch(`/bookings/${id}/status`).set(auth(providerToken)).send({ status: 'cancelled' })).status).toBe(409);
  });

  test('rule 5: customers cancel only own bookings, and only 2+ hours before start', async () => {
    const created = await book(customerToken, at('15:00'));
    const id = created.body.id;

    expect((await request(app).delete(`/bookings/${id}`).set(auth(customer2Token))).status).toBe(403); // not owner
    expect((await request(app).get(`/bookings/${id}`).set(auth(customer2Token))).status).toBe(403); // cannot read either

    // booking starting in 1 hour (inserted directly, bypassing the other rules)
    const soon = await Booking.create({
      customerId: customer.id, providerId: provider.id, serviceId: service.id,
      startAt: new Date(Date.now() + 3600 * 1000), endAt: new Date(Date.now() + 2 * 3600 * 1000), status: 'confirmed',
    });
    const tooLate = await request(app).delete(`/bookings/${soon.id}`).set(auth(customerToken));
    expect(tooLate.status).toBe(403);
    expect(tooLate.body.error.code).toBe('CANCELLATION_WINDOW_CLOSED');

    const ok = await request(app).delete(`/bookings/${id}`).set(auth(customerToken));
    expect(ok.status).toBe(200);
    expect(ok.body.status).toBe('cancelled');
    // slot is free again
    expect((await book(customer2Token, at('15:00'))).status).toBe(201);
  });

  test('customers only see their own bookings; admin sees all', async () => {
    const mine = await request(app).get('/bookings').set(auth(customer2Token));
    expect(mine.body.data.every((b) => b.customerId !== customer.id)).toBe(true);
    const all = await request(app).get('/bookings').set(auth(adminToken));
    expect(all.body.total).toBeGreaterThan(mine.body.total);
  });
});

describe('concurrency', () => {
  test('two simultaneous requests for the same slot create exactly one booking', async () => {
    const slot = at('16:00');
    const results = await Promise.all([book(customerToken, slot), book(customer2Token, slot)]);
    const statuses = results.map((r) => r.status).sort();
    expect(statuses).toEqual([201, 409]);
    expect(await Booking.count({ where: { providerId: provider.id, startAt: new Date(slot) } })).toBe(1);
  });

  test('ten simultaneous requests for the same slot create exactly one booking', async () => {
    const slot = at('13:00');
    const results = await Promise.all(Array.from({ length: 10 }, (_, i) => book(i % 2 ? customerToken : customer2Token, slot)));
    expect(results.filter((r) => r.status === 201)).toHaveLength(1);
    expect(results.filter((r) => r.status === 409)).toHaveLength(9);
  });
});
