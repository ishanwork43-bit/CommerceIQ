import test from 'node:test';
import assert from 'node:assert/strict';
import { withServer, request } from './http.js';
import { createApp } from '../server/app.js';

const A = '507f191e810c19729de86001';
const B = '507f191e810c19729de86002';
const secret = 'a-unique-and-private-test-secret-for-hmac-only';

function createFixture() {
  const records = new Map([[A, {
    _id: A, sku: 'MOU-001', name: 'Wireless Mouse', stock: 10,
    leadTimeDays: 4, safetyStock: 3
  }]]);
  const active = id => records.get(id)?.archivedAt ? null : records.get(id);
  const readProducts = async () => [...records.values()].filter(p => !p.archivedAt);
  const store = {
    list: async () => {
      const products = await readProducts();
      return { products, totalRecords: products.length };
    },
    findOne: async id => active(id),
    create: async data => {
      if ([...records.values()].some(p => p.sku === data.sku)) {
        const error = new Error('duplicate'); error.code = 11000; throw error;
      }
      const product = { _id: B, ...data };
      records.set(B, product);
      return product;
    },
    update: async (id, data, expectedStock) => {
      const old = active(id);
      if (!old || (expectedStock !== undefined && old.stock !== expectedStock)) return null;
      if ([...records.values()].some(p => p._id !== id && p.sku === data.sku)) {
        const error = new Error('duplicate'); error.code = 11000; throw error;
      }
      const updated = { ...old, ...data };
      records.set(id, updated);
      return old;
    },
    archive: async id => {
      const product = active(id);
      if (product) product.archivedAt = new Date();
      return product;
    }
  };
  const app = createApp({
    readProducts,
    readSales: async () => [],
    productStore: store,
    loginUser: async (email, password) =>
      email === 'admin@example.com' && password === 'strong-password'
        ? { id: '507f191e810c19729de86009', role: 'superadmin', active: true, tokenVersion: 0 }
        : null,
    findUser: async id => id === '507f191e810c19729de86009' ? { role: 'superadmin', active: true, tokenVersion: 0 } : null,
    jwtSecret: secret
  });
  return { app, records };
}

async function login(base) {
  const response = await request(base, '/api/v1/auth/login', {
    method: 'POST', body: { email: 'admin@example.com', password: 'strong-password' }
  });
  assert.equal(response.status, 200);
  return (await response.json()).accessToken;
}

const validProduct = {
  sku: 'CAB-002', name: ' USB-C Cable ', stock: 8,
  leadTimeDays: 3, safetyStock: 2
};

test('valid login returns a JWT, invalid credentials are rejected', async () => {
  await withServer(createFixture().app, async base => {
    const wrong = await request(base, '/api/v1/auth/login', {
      method: 'POST', body: { email: 'admin@example.com', password: 'wrong' }
    });
    assert.equal(wrong.status, 401);
    const token = await login(base);
    assert.equal(token.split('.').length, 3);
  });
});

test('product reads return a record or clean errors', async () => {
  await withServer(createFixture().app, async base => {
    const token = await login(base);
    assert.equal((await request(base, '/api/v1/products/' + A, { token })).status, 200);
    assert.equal((await request(base, '/api/v1/products/bad-id', { token })).status, 400);
    assert.equal((await request(base, '/api/v1/products/' + B, { token })).status, 404);
  });
});

test('write routes reject missing and invalid authorization', async () => {
  await withServer(createFixture().app, async base => {
    assert.equal((await request(base, '/api/v1/products', { method: 'POST', body: validProduct })).status, 401);
    assert.equal((await request(base, '/api/v1/products/' + A, { method: 'PATCH', body: { stock: 3 }, token: 'not-a-jwt' })).status, 401);
    assert.equal((await request(base, '/api/v1/products/' + A, { method: 'DELETE' })).status, 401);
  });
});

test('Super Admin can create and update a product, and duplicate SKUs return 409', async () => {
  const fixture = createFixture();
  await withServer(fixture.app, async base => {
    const token = await login(base);
    const created = await request(base, '/api/v1/products', {
      method: 'POST', token, body: validProduct
    });
    assert.equal(created.status, 201);
    const newProduct = (await created.json()).product;
    assert.equal(newProduct.name, 'USB-C Cable');

    const updated = await request(base, '/api/v1/products/' + B, {
      method: 'PATCH', token, body: { stock: 20, expectedStock: 8 }
    });
    assert.equal(updated.status, 200);
    assert.equal((await updated.json()).product.stock, 20);

    const duplicate = await request(base, '/api/v1/products', {
      method: 'POST', token, body: { ...validProduct, sku: 'MOU-001' }
    });
    assert.equal(duplicate.status, 409);
  });
});

test('reject unknown fields, unsafe stock and invalid product IDs', async () => {
  await withServer(createFixture().app, async base => {
    const token = await login(base);
    const badField = await request(base, '/api/v1/products', {
      method: 'POST', token, body: { ...validProduct, isAdmin: true }
    });
    assert.equal(badField.status, 400);
    const invalidStock = await request(base, '/api/v1/products', {
      method: 'POST', token, body: { ...validProduct, stock: -3 }
    });
    assert.equal(invalidStock.status, 400);
    const fractionalStock = await request(base, '/api/v1/products/' + A, {
      method: 'PATCH', token, body: { stock: 2.4, expectedStock: 10 }
    });
    assert.equal(fractionalStock.status, 400);
    assert.equal((await request(base, '/api/v1/products/bad-id', {
      method: 'DELETE', token
    })).status, 400);
  });
});

test('stock adjustments require the current count and metadata edits leave stock alone', async () => {
  const { app, records } = createFixture();
  await withServer(app, async base => {
    const token = await login(base);
    const patch = body => request(base, '/api/v1/products/' + A, { method: 'PATCH', token, body });
    for (const body of [{ stock: 12 }, { expectedStock: 10 }, { stock: 12, expectedStock: -1 }]) {
      assert.equal((await patch(body)).status, 400);
    }
    assert.equal((await patch({ stock: 12, expectedStock: 9, name: 'Stale' })).status, 409);
    assert.equal(records.get(A).name, 'Wireless Mouse');
    assert.equal((await patch({ name: 'Mouse' })).status, 200);
    assert.equal(records.get(A).stock, 10);
  });
});

test('archive keeps the product but hides it from reads, forecasts and edits', async () => {
  const { app, records } = createFixture();
  await withServer(app, async base => {
    const token = await login(base);
    const path = '/api/v1/products/' + A;
    assert.equal((await request(base, path, { method: 'DELETE', token })).status, 204);
    assert.ok(records.get(A).archivedAt);
    assert.equal((await request(base, path, { token })).status, 404);
    assert.equal((await request(base, path, { method: 'PATCH', token, body: { name: 'Mouse' } })).status, 404);
    assert.equal((await request(base, path, { method: 'DELETE', token })).status, 404);
    for (const url of ['/api/v1/products', '/api/v1/inventory/forecast']) {
      assert.deepEqual((await (await request(base, url, { token })).json()).items, []);
    }
  });
});

test('Super Admin can archive a product that has no sales', async () => {
  await withServer(createFixture().app, async base => {
    const token = await login(base);
    const created = await request(base, '/api/v1/products', { method: 'POST', token, body: validProduct });
    assert.equal(created.status, 201);
    const removed = await request(base, '/api/v1/products/' + B, { method: 'DELETE', token });
    assert.equal(removed.status, 204);
    assert.equal((await request(base, '/api/v1/products/' + B, { token })).status, 404);
  });
});

test('authentication is disabled when JWT_SECRET is not configured safely', async () => {
  // Use a fresh app with explicit insecure secret rather than a database connection.
  await withServer(createApp({
    jwtSecret: 'replace_with_secret',
    loginUser: async () => null,
    readProducts: async () => [],
    readSales: async () => []
  }), async base => {
    const res = await request(base, '/api/v1/auth/login', {
      method: 'POST', body: { email: 'admin@example.com', password: 'x' }
    });
    assert.equal(res.status, 503);
  });
});
