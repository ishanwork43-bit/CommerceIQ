import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import jwt from 'jsonwebtoken';
import { io as connect } from 'socket.io-client';
import { createToken } from '../server/auth.js';
import { createInventoryServer } from '../server/realtime.js';
import { request } from './http.js';

const jwtSecret = randomUUID();
const admin = { id: '507f191e810c19729de86009', role: 'superadmin', active: true, tokenVersion: 0 };
const token = createToken(admin, jwtSecret);
const id = '507f191e810c19729de86001';

async function start(t, options = {}) {
  const { app, server, io } = createInventoryServer({ jwtSecret, findUser: async () => admin, ...options });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port;
  const clients = [];
  t.after(async () => {
    for (const client of clients) client.disconnect();
    await io.close();
  });
  function client(value) {
    const socket = connect(base, { auth: { token: value }, reconnection: false, transports: ['websocket'] });
    clients.push(socket);
    return socket;
  }
  return { base, client, events: app.locals.inventoryEvents };
}

test('socket handshake rejects missing, malformed, forged, expired and unsupported credentials', { timeout: 5000 }, async t => {
  let user = admin;
  const { client } = await start(t, { findUser: async () => user });
  const expired = jwt.sign({ role: 'superadmin', active: true, tokenVersion: 0 }, jwtSecret, {
    subject: admin.id, issuer: 'commerceiq', audience: 'commerceiq-api', expiresIn: -1
  });
  const reader = { ...admin, role: 'reader' };
  for (const value of [undefined, 'invalid', createToken(admin, randomUUID()), expired, createToken(reader, jwtSecret)]) {
    const [error] = await once(client(value), 'connect_error');
    assert.equal(error.message, 'Access denied.');
  }
  for (user of [reader, null]) {
    const [error] = await once(client(token), 'connect_error');
    assert.equal(error.message, 'Access denied.');
  }
});

test('each stock change reaches both clients once and alerts fire only on crossings', { timeout: 5000 }, async t => {
  let product = { _id: id, name: 'Cable', stock: 6, safetyStock: 3, leadTimeDays: 1 };
  const productStore = {
    async update(_, changes) {
      const previous = product;
      product = { ...product, ...changes };
      return previous;
    }
  };
  const { base, client, events } = await start(t, { productStore, readSales: async () => [] });
  const first = client(token);
  const second = client(token);
  await Promise.all([once(first, 'connect'), once(second, 'connect')]);
  const alerts = [];
  const received = [];
  events.on('reorder:changed', event => alerts.push(event.reorder.needsReorder));
  first.on('inventory:updated', change => received.push(change.eventId));

  for (const stock of [3, 2, 7, 1]) {
    const messages = Promise.all([once(first, 'inventory:updated'), once(second, 'inventory:updated')]);
    const res = await request(base, '/api/v1/products/' + id, {
      method: 'PATCH', token, body: { expectedStock: product.stock, stock }
    });
    assert.equal(res.status, 200);
    const [[update], [other]] = await messages;
    assert.deepEqual(update, other);
    assert.equal(update.productId, id);
    assert.equal(update.type, 'stock:updated');
    if (stock === 2) assert.equal(update.reorder, null);
    else assert.deepEqual(update.reorder, { name: 'Cable', stock, needsReorder: stock <= 3, reorderPoint: 3 });
  }
  assert.deepEqual(alerts, [true, false, true]);
  assert.equal(received.length, 4);
  assert.equal(new Set(received).size, 4);
});

test('deleted accounts disconnect before the next notification', { timeout: 5000 }, async t => {
  let user = admin;
  const { client, events } = await start(t, { findUser: async () => user });
  const socket = client(token);
  await once(socket, 'connect');
  let count = 0;
  socket.on('inventory:updated', () => count++);
  user = null;
  const disconnected = once(socket, 'disconnect');
  events.emit('stock:updated', { productId: id }, admin.id);
  await disconnected;
  assert.equal(count, 0);
});

test('failed sale and stock writes publish no success or reorder events', async t => {
  async function fail() { throw new Error('simulated write failure'); }
  const { base, events } = await start(t, {
    saveSale: fail, productStore: { update: fail }, readSales: async () => []
  });
  const changes = [];
  for (const type of ['sale:recorded', 'stock:updated', 'reorder:changed']) {
    events.on(type, change => changes.push(change));
  }
  const sale = await request(base, '/api/v1/sales', {
    method: 'POST', token, body: { productId: id, quantity: 1, date: '2025-01-01' }
  });
  const stock = await request(base, '/api/v1/products/' + id, {
    method: 'PATCH', token, body: { stock: 2, expectedStock: 7 }
  });
  assert.equal(sale.status, 500);
  assert.equal(stock.status, 500);
  assert.deepEqual(changes, []);
});

test('a listener failure does not turn a committed sale into an HTTP error', async t => {
  const { base, events } = await start(t, {
    saveSale: async () => ({ sale: { _id: 'sale', product: id }, remainingStock: 2 })
  });
  const log = t.mock.method(console, 'error', () => {});
  events.on('sale:recorded', () => { throw new Error('internal detail'); });
  const res = await request(base, '/api/v1/sales', {
    method: 'POST', token, body: { productId: id, quantity: 1, date: '2025-01-01' }
  });
  assert.equal(res.status, 201);
  assert.equal((await res.json()).remainingStock, 2);
  assert.deepEqual(log.mock.calls[0].arguments, ['Inventory event handler failed.']);
});

test('an unavailable account lookup rejects the handshake without exposing errors', async t => {
  const { client } = await start(t, {
    findUser: async () => { throw new Error('internal detail'); }
  });
  const [error] = await once(client(token), 'connect_error');
  assert.equal(error.message, 'Authentication unavailable.');
});
