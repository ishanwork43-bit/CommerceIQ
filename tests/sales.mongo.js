import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import sharp from 'sharp';
import { readdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { io as connect } from 'socket.io-client';
import { createInventoryServer } from '../server/realtime.js';
import { createApp } from '../server/app.js';
import { createToken } from '../server/auth.js';
import Product from '../server/models/Product.js';
import SaleRecord from '../server/models/SaleRecord.js';
import User from '../server/models/User.js';
import { daysAgo } from '../phase-1/js/forecast.js';
import { request, withServer } from './http.js';

const dbName = 'commerceiq_test_' + randomUUID();
const jwtSecret = randomUUID();
const imageDirectory = join(process.cwd(), 'uploads', dbName);
const app = createApp({ jwtSecret, imageDirectory });
let token, shopId;

before(async () => {
  await mongoose.connect('mongodb://127.0.0.1:27017', { dbName, directConnection: true, serverSelectionTimeoutMS: 5000 });
  const hello = await mongoose.connection.db.admin().command({ hello: 1 });
  assert.ok(hello.setName, 'Start a local MongoDB replica set for transaction tests.');
  await Promise.all([Product.init(), SaleRecord.init(), User.init()]);
  const admin = await User.create({ ownerName: 'Admin', shopName: 'Demo', role: 'superadmin', email: 'admin@example.test', passwordHash: randomUUID() });
  shopId = admin._id;
  token = createToken(admin, jwtSecret);
});

after(async () => {
  try {
    if (mongoose.connection.db?.databaseName === dbName) await mongoose.connection.dropDatabase();
  } finally {
    await mongoose.disconnect();
    await rm(imageDirectory, { recursive: true, force: true });
  }
});

async function createProduct(sku) {
  const product = await Product.create({ shopId, sku, name: 'Mouse', stock: 7, leadTimeDays: 4, safetyStock: 1 });
  return product.id;
}

function sell(base, productId, quantity, date = daysAgo(0)) {
  return request(base, '/api/v1/sales', { method: 'POST', token, body: { productId, quantity, date } });
}

test('a real login grants inventory access until the account is removed', async () => {
  const email = 'temporary@example.test';
  const password = randomUUID();
  const user = await User.create({ ownerName: 'Test', shopName: 'Shop', email, passwordHash: await bcrypt.hash(password, 4) });
  await withServer(app, async base => {
    const login = await request(base, '/api/v1/auth/login', {
      method: 'POST', body: { email, password }
    });
    assert.equal(login.status, 200);
    const { accessToken } = await login.json();
    const read = () => request(base, '/api/v1/products', { token: accessToken });
    assert.equal((await read()).status, 200);
    await user.deleteOne();
    assert.equal((await read()).status, 403);
  });
});

test('only one competing sale can buy the last units, and a stale edit cannot undo it', async () => {
  const id = await createProduct('LAST');
  await withServer(app, async base => {
    const responses = await Promise.all([sell(base, id, 7), sell(base, id, 7)]);
    assert.deepEqual(responses.map(res => res.status).sort(), [201, 409]);
    assert.equal(await SaleRecord.countDocuments({ product: id }), 1);
    const path = '/api/v1/products/' + id;
    const patch = body => request(base, path, { method: 'PATCH', token, body });
    assert.equal((await patch({ stock: 9, expectedStock: 7 })).status, 409);
    assert.equal((await Product.findById(id)).stock, 0);
    assert.equal((await patch({ stock: 2, expectedStock: 0 })).status, 200);
    assert.equal((await Product.findById(id)).stock, 2);
  });
});

test('forecast counts recent sales only and archiving preserves all references', async () => {
  const id = await createProduct('HISTORY');
  // Products saved before v0.5 have no archive field.
  await Product.updateOne({ _id: id }, { $unset: { archivedAt: 1 } });
  await withServer(app, async base => {
    assert.equal((await sell(base, id, 1, daysAgo(7))).status, 201);
    assert.equal((await sell(base, id, 4, daysAgo(6))).status, 201);
    const forecast = '/api/v1/inventory/forecast?productId=' + id;
    const [item] = (await (await request(base, forecast, { token })).json()).items;
    assert.equal(item.stock, 2);
    assert.equal(item.unitsSold, 4);
    assert.equal(item.reorderPoint, 4);
    assert.equal(item.needsReorder, true);

    const path = '/api/v1/products/' + id;
    assert.equal((await request(base, path, { method: 'DELETE', token })).status, 204);
    assert.equal((await request(base, path, { token })).status, 404);
    assert.equal((await request(base, forecast, { token })).status, 404);
    assert.equal((await sell(base, id, 1)).status, 404);
    assert.equal(await SaleRecord.countDocuments({ product: id }), 2);
    const product = await Product.findById(id);
    assert.ok(product.archivedAt);
    assert.equal(product.stock, 2);
  });
});

test('a sale racing with archival leaves consistent stock and history', async () => {
  const id = await createProduct('ARCHIVE');
  await withServer(app, async base => {
    const [sale, archive] = await Promise.all([
      sell(base, id, 2),
      request(base, '/api/v1/products/' + id, { method: 'DELETE', token })
    ]);
    assert.equal(archive.status, 204);
    assert.ok([201, 404].includes(sale.status));
    const product = await Product.findById(id);
    assert.ok(product.archivedAt);
    assert.equal(product.stock, sale.status === 201 ? 5 : 7);
    assert.equal(await SaleRecord.countDocuments({ product: id }), sale.status === 201 ? 1 : 0);
  });
});

test('a failed sale insert rolls back the deduction', async () => {
  const id = await createProduct('ROLLBACK');
  const emitted = [];
  const collect = change => emitted.push(change);
  app.locals.inventoryEvents.on('sale:recorded', collect);
  // Force MongoDB to reject inserts for this product after the stock update.
  await mongoose.connection.db.command({
    collMod: SaleRecord.collection.name,
    validator: { product: { $ne: new mongoose.Types.ObjectId(id) } }
  });
  await withServer(app, async base => {
    const res = await sell(base, id, 3);
    assert.equal(res.status, 500);
    assert.deepEqual(await res.json(), { error: 'Internal server error.' });
    assert.equal((await Product.findById(id)).stock, 7);
    assert.equal(await SaleRecord.countDocuments({ product: id }), 0);
  });
  app.locals.inventoryEvents.off('sale:recorded', collect);
  assert.deepEqual(emitted, []);
});

async function listProducts(base, query) {
  const res = await request(base, '/api/v1/products?' + query, { token });
  assert.equal(res.status, 200);
  return res.json();
}

test('MongoDB pages matching products while forecasts still include every active product', async () => {
  const batch = Array.from({ length: 12 }, (_, index) => {
    const number = String(12 - index).padStart(2, '0');
    return { shopId, sku: 'SET-' + number, name: 'Batch ' + number, stock: 8, leadTimeDays: 1, safetyStock: 2 };
  });
  await Product.insertMany(batch);
  await withServer(app, async base => {
    const first = await listProducts(base, 'search=batch');
    assert.deepEqual(first.pagination, { currentPage: 1, limit: 10, totalRecords: 12, totalPages: 2 });
    assert.equal(first.items.length, 10);
    assert.equal(first.items[0].name, 'Batch 01');
    const second = await listProducts(base, 'search=batch&page=2');
    assert.deepEqual(second.items.map(p => p.name), ['Batch 11', 'Batch 12']);
    const beyond = await listProducts(base, 'search=batch&page=3');
    assert.deepEqual(beyond.items, []);
    assert.deepEqual(beyond.pagination, { currentPage: 3, limit: 10, totalRecords: 12, totalPages: 2 });

    const forecast = await request(base, '/api/v1/inventory/forecast', { token });
    const { items } = await forecast.json();
    assert.equal(items.filter(p => p.name.startsWith('Batch ')).length, 12);
  });
});

test('search, inventory status and stable sorting apply before pagination and counting', async () => {
  const records = [
    { sku: 'CB-01', name: 'USB+ Cable', stock: 2 },
    { sku: 'USB-02', name: 'Adapter', stock: 3 },
    { sku: 'CB-03', name: 'USB Hub', stock: 2 },
    { sku: 'CB-04', name: 'USB Charger', stock: 0 },
    { sku: 'CB-05', name: 'USB Stand', stock: 2, safetyStock: 1 },
    { sku: 'CB-06', name: 'USB Case', stock: 1, archivedAt: new Date() },
    { sku: 'CB-07', name: 'Mouse', stock: 1 }
  ];
  await Product.insertMany(records.map(p => ({ shopId, leadTimeDays: 1, safetyStock: 3, ...p })));
  await withServer(app, async base => {
    const query = 'search=usb&status=low-stock&sort=stock&order=desc&limit=2';
    const first = await listProducts(base, query);
    const second = await listProducts(base, query + '&page=2');
    assert.deepEqual(first.pagination, { currentPage: 1, limit: 2, totalRecords: 3, totalPages: 2 });
    assert.deepEqual(first.items.map(p => p.sku), ['USB-02', 'CB-01']);
    assert.deepEqual(second.items.map(p => p.sku), ['CB-03']);

    for (const [filter, expected] of [
      ['search=usb&sort=stock&order=asc&limit=1', ['CB-04']],
      ['search=usb&status=out-of-stock', ['CB-04']],
      ['search=usb&status=in-stock', ['CB-05']],
      ['search=USB%2B', ['CB-01']],
      ['search=usb&order=desc&limit=2', ['CB-01', 'CB-05']]
    ]) {
      const page = await listProducts(base, filter);
      assert.deepEqual(page.items.map(p => p.sku), expected, filter);
    }
    const empty = await listProducts(base, 'search=.*');
    assert.deepEqual(empty.items, []);
    assert.deepEqual(empty.pagination, { currentPage: 1, limit: 10, totalRecords: 0, totalPages: 0 });
  });
});

test('concurrent replacements leave one referenced file and archiving removes it', async () => {
  const id = await createProduct('PHOTO');
  const productPath = '/api/v1/products/' + id;
  await withServer(app, async base => {
    async function upload(background) {
      const bytes = await sharp({ create: { width: 10, height: 10, channels: 3, background } }).png().toBuffer();
      const body = new FormData();
      body.append('image', new Blob([bytes], { type: 'image/png' }), 'test.png');
      return fetch(base + productPath + '/image', {
        method: 'PUT', headers: { authorization: 'Bearer ' + token }, body
      });
    }
    const results = await Promise.all([upload('red'), upload('blue')]);
    assert.deepEqual(results.map(res => res.status), [204, 204]);
    const product = await Product.findById(id);
    assert.deepEqual(await readdir(imageDirectory), [product.imageName]);
    const detail = await request(base, productPath, { token });
    const { product: visible } = await detail.json();
    assert.equal(visible.hasImage, true);
    assert.equal(visible.imageName, undefined);
    assert.equal((await request(base, productPath + '/image', { token })).status, 200);
    assert.equal((await request(base, productPath, { method: 'DELETE', token })).status, 204);
    assert.equal((await Product.findById(id)).imageName, null);
    assert.equal((await request(base, productPath + '/image', { token })).status, 404);
    assert.equal((await upload('green')).status, 404);
    assert.deepEqual(await readdir(imageDirectory), []);
  });
});

test('a committed sale reaches the demand-based reorder point and a restock clears it', { timeout: 10000 }, async t => {
  const { server, io } = createInventoryServer({ jwtSecret, imageDirectory });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port;
  const socket = connect(base, { auth: { token }, reconnection: false });
  t.after(async () => {
    socket.disconnect();
    await io.close();
  });
  await once(socket, 'connect');
  const { id } = await Product.create({ shopId, sku: 'LIVE', name: 'Mouse', stock: 6, leadTimeDays: 4, safetyStock: 1 });
  const recorded = once(socket, 'inventory:updated');
  assert.equal((await sell(base, id, 3)).status, 201);
  const [sale] = await recorded;
  assert.equal(sale.type, 'sale:recorded');
  assert.deepEqual(sale.reorder, { name: 'Mouse', stock: 3, needsReorder: true, reorderPoint: 3 });
  assert.equal(await SaleRecord.countDocuments({ product: id }), 1);

  const restocked = once(socket, 'inventory:updated');
  const res = await request(base, '/api/v1/products/' + id, {
    method: 'PATCH', token, body: { expectedStock: 3, stock: 8 }
  });
  assert.equal(res.status, 200);
  const [update] = await restocked;
  assert.equal(update.type, 'stock:updated');
  assert.equal(update.reorder.needsReorder, false);
});

test('production images survive app restart, stay private and are cleared on removal or archive', async () => {
  const id = await createProduct('PERSIST');
  const path = '/api/v1/products/' + id;
  const image = path + '/image';
  const production = () => createApp({ jwtSecret, imageDirectory, production: true });
  async function upload(base, background) {
    const png = await sharp({ create: { width: 35, height: 30, channels: 3, background } }).png().toBuffer();
    const body = new FormData();
    body.append('image', new Blob([png], { type: 'image/png' }), 'demo.png');
    const res = await fetch(base + image, { method: 'PUT', headers: { authorization: 'Bearer ' + token }, body });
    assert.equal(res.status, 204);
  }
  async function download(base) {
    const res = await request(base, image, { token });
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('content-type'), 'image/webp');
    return Buffer.from(await res.arrayBuffer());
  }

  await withServer(app, base => upload(base, 'green'));
  let saved;
  await withServer(production(), async base => {
    const local = await download(base);
    await upload(base, 'red');
    saved = await download(base);
    assert.notDeepEqual(saved, local);
    assert.deepEqual(await readdir(imageDirectory), []);
    assert.equal((await Product.findById(id).lean()).imageData, undefined);
  });

  await withServer(production(), async base => {
    assert.equal((await request(base, image)).status, 401);
    assert.deepEqual(await download(base), saved);
    for (const url of ['/api/v1/products?search=PERSIST', '/api/v1/inventory/forecast?productId=' + id]) {
      const { items } = await (await request(base, url, { token })).json();
      assert.equal(items[0].hasImage, true);
      assert.equal(items[0].imageData, undefined);
      assert.equal(items[0].imageName, undefined);
    }
    await upload(base, 'blue');
    assert.notDeepEqual(await download(base), saved);
    assert.equal((await request(base, image, { method: 'DELETE', token })).status, 204);
    assert.equal((await request(base, image, { token })).status, 404);
    assert.equal((await Product.findById(id).select('+imageData')).imageData, null);
    await upload(base, 'green');
    assert.equal((await request(base, path, { method: 'DELETE', token })).status, 204);
    const archived = await Product.findById(id).select('+imageData');
    assert.equal(archived.imageData, null);
    assert.equal(archived.imageStored, false);
  });
});
