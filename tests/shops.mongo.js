import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { execFileSync } from 'node:child_process';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import sharp from 'sharp';
import { io } from 'socket.io-client';
import { createInventoryServer } from '../server/realtime.js';
import { createToken } from '../server/auth.js';
import User from '../server/models/User.js';
import Product from '../server/models/Product.js';
import SaleRecord from '../server/models/SaleRecord.js';
import { daysAgo } from '../phase-1/js/forecast.js';
import { request } from './http.js';

const dbName = 'commerceiq_shops_' + randomUUID();
const uri = 'mongodb://127.0.0.1:27017/' + dbName + '?directConnection=true';
const jwtSecret = randomUUID();
const password = randomUUID();
const registration = {
  ownerName: 'Ada', shopName: 'Stationery', email: 'ada@example.test', password, confirmPassword: password
};
const products = '/api/v1/products';
const users = '/api/v1/users';
const sales = '/api/v1/sales';
const forecast = '/api/v1/inventory/forecast';
const item = { sku: 'P-01', name: 'Pencil', stock: 6, leadTimeDays: 4, safetyStock: 1 };

before(async () => {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
  await Promise.all([User.init(), Product.init(), SaleRecord.init()]);
});
after(async () => {
  if (mongoose.connection.db?.databaseName === dbName) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

async function setup(t) {
  const { server, io: hub } = createInventoryServer({ jwtSecret, production: true });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port;
  const sockets = [];
  t.after(async () => {
    for (const socket of sockets) socket.disconnect();
    await hub.close();
  });
  function connect(token) {
    const socket = io(base, { auth: { token }, reconnection: false });
    sockets.push(socket);
    return socket;
  }
  return {
    base, connect,
    post: (path, body, token) => request(base, path, { method: 'POST', body, token }),
    login: email => request(base, '/api/v1/auth/login', { method: 'POST', body: { email, password } })
  };
}

async function account(email, role = 'shopkeeper') {
  const user = await User.create({
    email, role, passwordHash: await bcrypt.hash(password, 4), ownerName: 'Demo', shopName: email.split('@')[0]
  });
  return { id: user.id, token: createToken(user, jwtSecret) };
}

test('signup normalizes email, hashes passwords, rejects duplicates and signs in', async t => {
  const { post, login } = await setup(t);
  const register = '/api/v1/auth/register';
  const response = await post(register, { ...registration, email: ' ADA@Example.test ' });
  assert.equal(response.status, 201);
  const user = await User.findOne({ email: registration.email }).select('+passwordHash');
  assert.equal(user.role, 'shopkeeper');
  assert.equal(await bcrypt.compare(password, user.passwordHash), true);
  assert.equal((await post(register, registration)).status, 409);
  const session = await (await login(registration.email)).json();
  assert.equal(session.role, 'shopkeeper');
  assert.ok(session.accessToken);
  assert.equal(session.passwordHash, undefined);
});

test('registration rejects invalid fields, role injection and excessive attempts', async t => {
  const { post } = await setup(t);
  const path = '/api/v1/auth/register';
  for (const change of [{ role: 'superadmin' }, { ownerName: ' ' }, { shopName: '' }, { email: 'bad' }, { password: 'short' }]) {
    assert.equal((await post(path, { ...registration, ...change })).status, 400);
  }
  assert.equal((await post(path, registration)).status, 429);
  const other = await setup(t);
  for (const change of [{ confirmPassword: 'wrong' }, { shopId: 'another' }, { password: 'a'.repeat(73) }]) {
    assert.equal((await other.post(path, { ...registration, ...change })).status, 400);
  }
});

test('shops can reuse SKUs but cannot read, edit, sell, archive or replace each other’s photos', async t => {
  const { base, post } = await setup(t);
  const a = await account('art@example.test');
  const b = await account('books@example.test');
  const first = await post(products, item, a.token);
  assert.equal(first.status, 201);
  const id = (await first.json()).product.id;
  const path = products + '/' + id;
  assert.equal((await post(products, item, a.token)).status, 409);
  assert.equal((await post(products, { ...item, name: 'Book' }, b.token)).status, 201);
  assert.equal((await post(products, { ...item, shopId: a.id }, b.token)).status, 400);
  const get = path => request(base, path, { token: b.token });
  const list = await (await get(products + '?limit=1&status=in-stock&sort=stock')).json();
  assert.equal(list.pagination.totalRecords, 1);
  assert.equal(list.items[0].name, 'Book');
  assert.deepEqual((await (await get(products + '?search=Pencil')).json()).items, []);
  assert.equal((await get(path)).status, 404);
  assert.equal((await get(forecast + '?productId=' + id)).status, 404);
  assert.equal((await request(base, path, { token: b.token, method: 'PATCH', body: { stock: 8, expectedStock: 6 } })).status, 404);
  const image = path + '/image';
  const png = await sharp({ create: { width: 12, height: 12, channels: 3, background: 'blue' } }).png().toBuffer();
  function upload(token) {
    const body = new FormData();
    body.append('image', new Blob([png], { type: 'image/png' }), 'photo.png');
    return fetch(base + image, { method: 'PUT', headers: { authorization: 'Bearer ' + token }, body });
  }
  assert.equal((await upload(a.token)).status, 204);
  assert.equal((await upload(b.token)).status, 404);
  assert.equal((await get(image)).status, 404);
  for (const url of [image, path]) {
    assert.equal((await request(base, url, { token: b.token, method: 'DELETE' })).status, 404);
  }
  assert.equal((await request(base, image, { token: a.token })).status, 200);
  const sale = { productId: id, quantity: 3, date: daysAgo(0) };
  assert.equal((await post(sales, sale, b.token)).status, 404);
  assert.equal((await post(sales, { ...sale, shopId: a.id }, b.token)).status, 400);
  assert.equal((await post(sales, sale, a.token)).status, 201);
  assert.equal(await SaleRecord.countDocuments({ shopId: a.id, product: id }), 1);
  const [own] = (await (await request(base, forecast, { token: a.token })).json()).items;
  assert.equal(own.needsReorder, true);
  assert.equal(own.unitsSold, 3);
  const [other] = (await (await get('/api/inventory/forecast?shopId=' + a.id)).json()).items;
  assert.equal(other.stock, 6);
  assert.equal(other.unitsSold, 0);
  assert.equal(other.needsReorder, false);
});

test('only the owning shop receives changes and disabled sessions stay revoked', { timeout: 15000 }, async t => {
  const { base, connect, post, login } = await setup(t);
  const admin = await account('root@example.test', 'superadmin');
  const a = await account('paper@example.test');
  const b = await account('pens@example.test');
  const sockets = [a, a, b, admin].map(user => connect(user.token));
  await Promise.all(sockets.map(socket => once(socket, 'connect')));
  const events = sockets.map(() => []);
  sockets.forEach((socket, i) => socket.on('inventory:updated', msg => events[i].push(msg.productId)));
  for (const [index, user] of [[0, a], [2, b], [3, admin]]) {
    const received = once(sockets[index], 'inventory:updated');
    assert.equal((await post(products, item, user.token)).status, 201);
    await received;
  }
  assert.deepEqual(events.map(list => list.length), [1, 1, 1, 1]);
  assert.deepEqual(events[0], events[1]);
  assert.equal((await request(base, products + '/' + events[0][0], { token: admin.token })).status, 404);
  const change = (token, id, active) => request(base, users + '/' + id, { token, method: 'PATCH', body: { active } });
  assert.equal((await request(base, users, { token: a.token })).status, 403);
  assert.equal((await change(a.token, b.id, false)).status, 403);
  assert.equal((await change(admin.token, admin.id, false)).status, 403);
  assert.equal((await request(base, users)).status, 401);
  assert.equal((await request(base, users + '?limit=101', { token: admin.token })).status, 400);
  assert.equal((await request(base, users + '/' + a.id, {
    token: admin.token, method: 'PATCH', body: { active: true, role: 'superadmin' }
  })).status, 400);
  const pages = [];
  for (const page of [1, 2]) {
    const response = await request(base, users + '?search=pe&limit=1&page=' + page, { token: admin.token });
    const result = await response.json();
    assert.equal(result.pagination.totalPages, 2);
    pages.push(result.items[0]._id);
  }
  assert.deepEqual(pages.sort(), [a.id, b.id].sort());
  const search = () => request(base, users + '?search=paper&limit=1', { token: admin.token }).then(r => r.json());
  const results = await search();
  assert.equal(results.pagination.totalRecords, 1);
  assert.deepEqual(Object.keys(results.items[0]).sort(), ['_id','active','createdAt','email','ownerName','shopName']);
  const disconnected = Promise.all(sockets.slice(0, 2).map(s => once(s, 'disconnect')));
  assert.equal((await change(admin.token, a.id, false)).status, 204);
  await disconnected;
  assert.equal((await search()).counts.disabled, 1);
  assert.equal((await request(base, products, { token: a.token })).status, 403);
  assert.equal((await login('paper@example.test')).status, 401);
  assert.equal((await change(admin.token, a.id, true)).status, 204);
  assert.equal((await request(base, products, { token: a.token })).status, 403);
  await once(connect(a.token), 'connect_error');
  const fresh = await (await login('paper@example.test')).json();
  assert.equal((await request(base, products, { token: fresh.accessToken })).status, 200);
  assert.equal(sockets[2].connected, true);
});

test('legacy migration is opt-in, repeatable and preserves credentials, stock, images and sales', async t => {
  const name = dbName + '_legacy';
  const db = mongoose.connection.client.db(name);
  t.after(() => db.dropDatabase());
  const people = db.collection('users');
  const inventory = db.collection('products');
  const history = db.collection('salerecords');
  const email = 'original@example.test';
  const passwordHash = await bcrypt.hash(password, 4);
  const { insertedId: owner } = await people.insertOne({ email, passwordHash, role: 'admin' });
  await people.insertOne({ email: 'second@example.test', passwordHash, role: 'admin' });
  await inventory.createIndex({ sku: 1 }, { unique: true });
  const { insertedId: product } = await inventory.insertOne({ ...item, imageData: Buffer.from('sample'), imageStored: true });
  await history.insertOne({ product, quantity: 2, date: new Date() });
  const env = {
    MIGRATION_URI: 'mongodb://127.0.0.1:27017/' + name + '?directConnection=true',
    MIGRATION_DB: name, MIGRATION_ADMIN_EMAIL: email
  };
  const migrate = (...args) => execFileSync(process.execPath, ['scripts/migrate-shops.mjs', ...args], { env, stdio: 'pipe' });
  const orphan = await history.insertOne({ product: new mongoose.Types.ObjectId(), quantity: 1 });
  assert.throws(() => migrate('--dry-run'));
  await history.deleteOne({ _id: orphan.insertedId });
  migrate('--dry-run');
  assert.throws(() => migrate('--apply'));
  assert.equal(await people.countDocuments({ role: 'admin' }), 2);
  assert.equal((await inventory.findOne()).shopId, undefined);
  const before = await inventory.findOne();
  const sale = await history.findOne();
  migrate('--apply', '--disable-others');
  migrate('--apply');
  const admin = await people.findOne({ role: 'superadmin' });
  assert.equal(admin.email, email);
  assert.equal(admin.passwordHash, passwordHash);
  assert.equal(admin.shopName, 'CommerceIQ Demo');
  assert.equal(await people.countDocuments({ role: 'shopkeeper', active: false }), 1);
  assert.deepEqual(await inventory.findOne(), { ...before, shopId: owner });
  assert.deepEqual(await history.findOne(), { ...sale, shopId: owner });
  assert.equal(await inventory.indexExists('sku_1'), false);
  assert.ok(await inventory.indexExists('shopId_1_sku_1'));
});
