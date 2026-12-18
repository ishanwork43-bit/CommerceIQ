import test from 'node:test';
import assert from 'node:assert/strict';
import { addReceivedStock } from '../phase-1/js/inventory.js';

test('adds delivered units to existing stock', () => {
  assert.equal(addReceivedStock(10, 20), 30);
  assert.equal(addReceivedStock(0, 3), 3);
});

test('rejects zero, negative and fractional delivery quantities', () => {
  for (const quantity of [0, -1, 1.5]) {
    assert.throws(() => addReceivedStock(10, quantity), /Received quantity/);
  }
});

test('rejects invalid existing stock values', () => {
  for (const stock of [-1, 2.5, Number.NaN]) {
    assert.throws(() => addReceivedStock(stock, 2), /Current stock/);
  }
});

test('prevents unsafe integer overflow', () => {
  assert.throws(() => addReceivedStock(Number.MAX_SAFE_INTEGER, 1), /too large/);
});
