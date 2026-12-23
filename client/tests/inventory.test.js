import test from 'node:test';
import assert from 'node:assert/strict';
import { productQuery, restockBody, stockStatus, summarize } from '../src/inventory.js';

test('dashboard counts all forecast rows and uses the API reorder flags', () => {
  const items = [
    { stock: 8, unitsSold: 12, needsReorder: true },
    { stock: 7, unitsSold: 3, needsReorder: false }
  ];
  assert.deepEqual(summarize(items), { products: 2, stock: 15, sold: 15, alerts: [items[0]] });
  assert.deepEqual(summarize([]), { products: 0, stock: 0, sold: 0, alerts: [] });
});

test('stock status uses safety stock and handles zero separately', () => {
  assert.equal(stockStatus({ stock: 0, safetyStock: 0 }), 'Out of stock');
  assert.equal(stockStatus({ stock: 3, safetyStock: 3 }), 'Low stock');
  assert.equal(stockStatus({ stock: 4, safetyStock: 3 }), 'In stock');
});

test('product queries combine controls and encode user text as a single value', () => {
  const options = { page: 2, limit: 25, sort: 'stock', order: 'desc', search: ' USB+ & cable ', status: 'low-stock' };
  assert.equal(productQuery(options), '/products?page=2&limit=25&sort=stock&order=desc&search=USB%2B+%26+cable&status=low-stock');
  assert.equal(productQuery({ ...options, search: ' ', status: '' }), '/products?page=2&limit=25&sort=stock&order=desc');
});

test('restock sends the previous count and rejects invalid quantities and overflow', () => {
  assert.deepEqual(restockBody(7, 4), { expectedStock: 7, stock: 11 });
  assert.throws(() => restockBody(7, 0));
  assert.throws(() => restockBody(7, 1.5));
  assert.throws(() => restockBody(Number.MAX_SAFE_INTEGER, 1));
});
