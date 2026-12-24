import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { createApp } from '../server/app.js';
import { createToken } from '../server/auth.js';
import { createLoginLimiter } from '../server/loginLimiter.js';
import { request, withServer } from './http.js';

const jwtSecret = randomUUID();
const admin = { id: '507f191e810c19729de86009', role: 'superadmin', active: true, tokenVersion: 0 };
const token = createToken(admin, jwtSecret);
const login = '/api/v1/auth/login';
const products = '/api/v1/products';
const productStore = { list: async () => ({ products: [], totalRecords: 0 }) };
const product = products + '/507f191e810c19729de86001';
const writes = [
  ['POST', products], ['PATCH', product], ['DELETE', product], ['POST', '/api/v1/sales']
];

test('the sixth login is blocked before checking credentials, even with a forwarded IP', async () => {
  let checks = 0;
  const app = createApp({
    jwtSecret, findUser: async () => admin, productStore,
    loginUser: async () => {
      checks++;
      return checks === 1 ? admin : null;
    }
  });
  await withServer(app, async base => {
    const body = { email: 'admin@example.test', password: 'test-password' };
    for (const status of [200, 401, 401, 401, 401]) {
      const res = await request(base, login, { method: 'POST', body });
      assert.equal(res.status, status);
    }
    const blocked = await fetch(base + login, {
      method: 'POST', body: JSON.stringify(body),
      headers: { 'content-type': 'application/json', 'x-forwarded-for': '192.0.2.1' }
    });
    assert.equal(blocked.status, 429);
    const seconds = Number(blocked.headers.get('retry-after'));
    assert.ok(seconds > 0 && seconds <= 900);
    assert.equal(checks, 5);
    assert.equal((await request(base, '/api/v1/health')).status, 200);
    assert.equal((await request(base, products, { token })).status, 200);
  });
});

test('malformed and oversized login requests count toward the same limit', async () => {
  const app = createApp({ jwtSecret, loginUser: assert.fail });
  await withServer(app, async base => {
    const post = body => fetch(base + login, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body
    });
    assert.equal((await post('x'.repeat(21000))).status, 413);
    for (let i = 0; i < 4; i++) assert.equal((await post('{')).status, 400);
    assert.equal((await post('{')).status, 429);
  });
});

test('the rolling window expires attempts individually and keeps the IP map bounded', () => {
  let time = 0;
  const limit = createLoginLimiter({ maxIps: 2, now: () => time });
  const res = { set() {}, status: code => ({ json: () => code }) };
  const attempt = ip => limit({ ip }, res, () => 200);

  assert.equal(attempt('a'), 200);
  assert.equal(attempt('b'), 200);
  time = 60000;
  for (let i = 0; i < 4; i++) assert.equal(attempt('a'), 200);
  assert.equal(attempt('c'), 429);
  time = 899999;
  assert.equal(attempt('a'), 429);
  assert.equal(attempt('b'), 200);
  time = 900000;
  assert.equal(attempt('a'), 200);
  assert.equal(attempt('a'), 429);
  time += 900000;
  assert.equal(attempt('c'), 200);
});

test('all inventory routes reject missing, malformed, wrongly signed and expired tokens', async () => {
  const app = createApp({ jwtSecret, findUser: assert.fail });
  const expired = jwt.sign({ role: admin.role }, jwtSecret, {
    issuer: 'commerceiq', audience: 'commerceiq-api', subject: admin.id, expiresIn: -1
  });
  const reads = [products, product, '/api/inventory/forecast', '/api/v1/inventory/forecast'];
  const routes = [...reads.map(path => ['GET', path]), ...writes];
  const invalid = [undefined, 'bad-token', createToken(admin, randomUUID()), expired];
  await withServer(app, async base => {
    for (const [method, path] of routes) {
      for (const value of invalid) {
        const res = await request(base, path, { method, token: value });
        assert.equal(res.status, 401, method + ' ' + path);
      }
    }
  });
});

test('inventory access requires matching supported roles in the JWT and database', async () => {
  const reader = { ...admin, role: 'reader' };
  const readerToken = createToken(reader, jwtSecret);
  let currentUser = reader;
  const app = createApp({ jwtSecret, findUser: async () => currentUser, productStore });
  await withServer(app, async base => {
    assert.equal((await request(base, products, { token: readerToken })).status, 403);
    for (const [user, value] of [[reader, token], [admin, readerToken], [reader, readerToken]]) {
      currentUser = user;
      for (const [method, path] of writes) {
        assert.equal((await request(base, path, { method, token: value })).status, 403);
      }
    }
    currentUser = null;
    assert.equal((await request(base, products, { token })).status, 403);
  });
});

test('malformed subjects fail before lookup and auth errors keep private details out of logs and responses', async t => {
  const log = t.mock.method(console, 'error', () => {});
  const app = createApp({
    jwtSecret,
    findUser: async () => { throw new Error('private database details'); }
  });
  await withServer(app, async base => {
    const badSubject = createToken({ ...admin, id: 'invalid' }, jwtSecret);
    assert.equal((await request(base, products, { token: badSubject })).status, 401);
    const failed = await request(base, products, { token });
    assert.equal(failed.status, 500);
    assert.deepEqual(await failed.json(), { error: 'Internal server error.' });

    const malformed = await fetch(base + login, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"password":"private"'
    });
    assert.equal(malformed.status, 400);
    assert.deepEqual(await malformed.json(), { error: 'Invalid JSON request.' });
    assert.deepEqual(log.mock.calls.map(call => call.arguments), [['Unexpected API error.']]);
  });
});

test('Render login limits use the last forwarded IP and ignore earlier entries', async () => {
  const app = createApp({ jwtSecret, render: true, loginUser: async () => null });
  await withServer(app, async base => {
    for (let i = 1; i <= 7; i++) {
      const client = i === 7 ? '192.0.2.2' : '192.0.2.1';
      const response = await fetch(base + login, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-forwarded-for': '198.51.100.' + i + ', ' + client },
        body: JSON.stringify({ email: 'demo@example.test', password: 'invalid' })
      });
      assert.equal(response.status, i === 6 ? 429 : 401);
    }
  });
});
