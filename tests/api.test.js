import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createToken } from '../server/auth.js';
import { request, withServer } from './http.js';
import { createApp } from '../server/app.js';
import { daysAgo } from '../phase-1/js/forecast.js';

const products = [
  { _id: '507f191e810c19729de86001', sku: 'MOU-001', name: 'Wireless Mouse', stock: 10, leadTimeDays: 4, safetyStock: 3 },
  { _id: '507f191e810c19729de86002', sku: 'KEY-002', name: 'Mechanical Keyboard', stock: 25, leadTimeDays: 5, safetyStock: 4 },
  { _id: '507f191e810c19729de86003', sku: 'CAB-003', name: 'USB-C Cable', stock: 6, leadTimeDays: 3, safetyStock: 3 }
];
const sales = [
  { product: products[0]._id, quantity: 4, date: new Date(daysAgo(1) + 'T00:00:00.000Z') },
  { product: products[0]._id, quantity: 5, date: new Date(daysAgo(3) + 'T00:00:00.000Z') },
  { product: products[0]._id, quantity: 5, date: new Date(daysAgo(6) + 'T00:00:00.000Z') },
  { product: products[1]._id, quantity: 2, date: new Date(daysAgo(2) + 'T00:00:00.000Z') },
  { product: products[2]._id, quantity: 8, date: new Date(daysAgo(1) + 'T00:00:00.000Z') },
  { product: products[2]._id, quantity: 6, date: new Date(daysAgo(4) + 'T00:00:00.000Z') }
];
const admin = { id: '507f191e810c19729de86009', role: 'superadmin', active: true, tokenVersion: 0 };
const auth = { jwtSecret: randomUUID(), findUser: async () => admin };
const token = createToken(admin, auth.jwtSecret);
const app = createApp({
  ...auth,
  productStore: { list: async () => ({ products, totalRecords: products.length }) },
  readProducts: async () => products,
  readSales: async (shopId, ids) => {
    assert.equal(shopId, admin.id);
    return sales.filter(sale => ids.includes(sale.product));
  }
});

test('health responds', async () => withServer(app, async url => {
  const res = await fetch(url + '/api/v1/health');
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { status: 'ok', service: 'commerceiq-api' });
}));

test('products endpoint lists saved product fields', async () => withServer(app, async url => {
  const res = await request(url, '/api/v1/products', { token });
  assert.equal(res.status, 200);
  const json = await res.json();
  assert.deepEqual(json.pagination, { currentPage: 1, limit: 10, totalRecords: 3, totalPages: 1 });
  assert.equal(json.items.length, 3);
  assert.equal(json.items[0].sku, 'MOU-001');
}));

test('the listing passes validated query values to the store and reports filtered totals', async () => {
  const productStore = {
    async list(options) {
      assert.deepEqual(options, {
        page: 2, limit: 100, search: 'Mouse', status: 'low-stock', sort: 'stock', order: 'desc'
      });
      return { products: [products[0]], totalRecords: 101 };
    }
  };
  await withServer(createApp({ ...auth, productStore }), async base => {
    const query = '?page=2&limit=100&search=%20Mouse%20&status=low-stock&sort=stock&order=desc';
    const res = await request(base, '/api/v1/products' + query, { token });
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.deepEqual(json.pagination, { currentPage: 2, limit: 100, totalRecords: 101, totalPages: 2 });
    assert.equal(json.items[0].id, products[0]._id);
  });
});

test('invalid product queries return 400 after authentication and before database access', async () => {
  const guarded = createApp({ ...auth, productStore: { list: assert.fail } });
  await withServer(guarded, async base => {
    assert.equal((await request(base, '/api/v1/products?limit=101')).status, 401);
    for (const query of [
      'page=0', 'page=-1', 'page=1.5', 'page=1e2', 'page=9007199254740991&limit=2',
      'limit=', 'limit=0', 'limit=101', 'limit=3x', 'limit=1&limit=2', 'page=1&page=2',
      'status=unknown', 'sort=archivedAt', 'order=up', 'search=%20', 'search=%00',
      'search=' + 'a'.repeat(61), 'search=a&search=b', 'search[$ne]=x', 'archivedAt=1'
    ]) {
      const res = await request(base, '/api/v1/products?' + query, { token });
      assert.equal(res.status, 400, query);
      assert.equal(typeof (await res.json()).error, 'string');
    }
  });
});

test('forecast keeps the 7-day average and reorder formula', async () => withServer(app, async url => {
  const res = await request(url, '/api/inventory/forecast', { token });
  assert.equal(res.status, 200);
  const json = await res.json();
  assert.equal(json.source, 'mongodb');
  const mouse = json.items.find(p => p.name === 'Wireless Mouse');
  assert.equal(mouse.unitsSold, 14);
  assert.equal(mouse.averageDailyDemand, 2);
  assert.equal(mouse.reorderPoint, 11);
  assert.equal(mouse.needsReorder, true);
}));

test('filter by product ID', async () => withServer(app, async url => {
  const res = await request(url, '/api/v1/inventory/forecast?productId=' + products[1]._id, { token });
  const json = await res.json();
  assert.equal(json.items.length, 1);
  assert.equal(json.items[0].name, 'Mechanical Keyboard');
}));

test('empty or unknown product ID is rejected', async () => withServer(app, async url => {
  assert.equal((await request(url, '/api/inventory/forecast?productId=', { token })).status, 400);
  const res = await request(url, '/api/inventory/forecast?productId=missing', { token });
  assert.equal(res.status, 404);
  assert.deepEqual(await res.json(), { error: 'Product not found.' });
}));

test('unknown route returns 404', async () => withServer(app, async url => {
  const res = await fetch(url + '/api/v1/nope');
  assert.equal(res.status, 404);
}));

test('database errors give a safe response', async () => {
  const broken = createApp({ ...auth, readProducts: async () => { throw new Error('Simulated DB error'); } });
  await withServer(broken, async url => {
    const res = await request(url, '/api/inventory/forecast', { token });
    assert.equal(res.status, 500);
    assert.deepEqual(await res.json(), { error: 'Internal server error.' });
  });
});
