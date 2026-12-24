import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../server/app.js';
import { createToken } from '../server/auth.js';
import { daysAgo } from '../phase-1/js/forecast.js';
import { request, withServer } from './http.js';

const jwtSecret = 'local-sales-test-signing-key-for-tests-only';
const admin = { id: '507f191e810c19729de86009', role: 'superadmin', active: true, tokenVersion: 0 };
const token = createToken(admin, jwtSecret);
const path = '/api/v1/sales';
const productId = '507f191e810c19729de86001';
const valid = { productId, quantity: 7, date: daysAgo(0) };

function salesApp(saveSale, user = admin) {
  return createApp({ jwtSecret, findUser: async () => user, saveSale });
}

test('only active account holders can record sales', async () => {
  const app = salesApp(assert.fail, null);
  await withServer(app, async base => {
    for (const [auth, status] of [[undefined, 401], ['bad-token', 401], [token, 403]]) {
      const res = await request(base, path, { method: 'POST', token: auth, body: valid });
      assert.equal(res.status, status);
    }
  });
});

test('invalid sales are rejected before writing', async () => {
  await withServer(salesApp(assert.fail), async base => {
    const invalid = [
      { productId: 'bad' }, { productId: [productId] }, { productId: undefined },
      { quantity: 0 }, { quantity: -1 }, { quantity: 1.5 }, { quantity: '2' },
      { quantity: Number.MAX_SAFE_INTEGER + 1 }, { quantity: undefined },
      { date: undefined }, { date: '2025-02-29' }, { date: '2024-13-01' },
      { date: '2024-1-01' }, { date: daysAgo(-1) }, { date: null }, { stock: 500 }
    ];
    for (const fields of invalid) {
      const res = await request(base, path, { method: 'POST', token, body: { ...valid, ...fields } });
      assert.equal(res.status, 400, JSON.stringify(fields));
    }
  });
});

test('missing products and insufficient stock have distinct responses', async () => {
  for (const [error, status] of [['product_not_found', 404], ['insufficient_stock', 409]]) {
    await withServer(salesApp(async () => ({ error })), async base => {
      const res = await request(base, path, { method: 'POST', token, body: valid });
      assert.equal(res.status, status);
    });
  }
});

test('a dated sale updates the seven-day forecast and remaining stock', async () => {
  const product = { _id: productId, stock: 10, leadTimeDays: 4, safetyStock: 1 };
  const records = [];
  const app = createApp({
    jwtSecret, findUser: async () => admin,
    readProducts: async () => [product],
    readSales: async () => records,
    saveSale: async ({ productId, quantity, date }) => {
      const sale = { _id: 'sale1', product: productId, quantity, date };
      records.push(sale);
      product.stock -= quantity;
      return { sale, remainingStock: product.stock };
    }
  });
  await withServer(app, async base => {
    const res = await request(base, path, { method: 'POST', token, body: valid });
    assert.equal(res.status, 201);
    assert.deepEqual(await res.json(), { sale: { id: 'sale1', ...valid }, remainingStock: 3 });
    assert.equal(records[0].date.toISOString(), valid.date + 'T00:00:00.000Z');
    const forecast = await request(base, '/api/v1/inventory/forecast', { token });
    const [item] = (await forecast.json()).items;
    assert.equal(item.stock, 3);
    assert.equal(item.unitsSold, 7);
    assert.equal(item.averageDailyDemand, 1);
    assert.equal(item.reorderPoint, 5);
    assert.equal(item.needsReorder, true);
  });
});
