import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import { createApp } from '../server/app.js';
import { createToken } from '../server/auth.js';
import Product from '../server/models/Product.js';
import SaleRecord from '../server/models/SaleRecord.js';
import User from '../server/models/User.js';
import { daysAgo } from '../phase-1/js/forecast.js';
import { request, withServer } from './http.js';

const dbName = 'commerceiq_test_' + randomUUID();
const jwtSecret = randomUUID();
const app = createApp({ jwtSecret });
let token;

before(async () => {
  await mongoose.connect('mongodb://127.0.0.1:27017', { dbName, serverSelectionTimeoutMS: 5000 });
  const hello = await mongoose.connection.db.admin().command({ hello: 1 });
  assert.ok(hello.setName, 'Start a local MongoDB replica set for transaction tests.');
  await Promise.all([Product.init(), SaleRecord.init(), User.init()]);
  const admin = await User.create({ email: 'admin@example.test', passwordHash: randomUUID() });
  token = createToken(admin, jwtSecret);
});

after(async () => {
  try {
    if (mongoose.connection.db?.databaseName === dbName) await mongoose.connection.dropDatabase();
  } finally {
    await mongoose.disconnect();
  }
});

async function createProduct(sku) {
  const product = await Product.create({ sku, name: 'Mouse', stock: 7, leadTimeDays: 4, safetyStock: 1 });
  return product.id;
}

function sell(base, productId, quantity, date = daysAgo(0)) {
  return request(base, '/api/v1/sales', { method: 'POST', token, body: { productId, quantity, date } });
}

test('a real login grants inventory access until the account is removed', async () => {
  const email = 'temporary@example.test';
  const password = randomUUID();
  const user = await User.create({ email, passwordHash: await bcrypt.hash(password, 4) });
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
});
