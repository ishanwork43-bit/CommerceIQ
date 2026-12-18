import test from 'node:test';
import assert from 'node:assert/strict';
import app from '../server/app.js';

async function withApi(check) {
  const server = await new Promise(resolve => {
    const running = app.listen(0, '127.0.0.1', () => resolve(running));
  });
  const base = 'http://127.0.0.1:' + server.address().port;

  try {
    await check(base);
  } finally {
    await new Promise((resolve, reject) => {
      server.close(error => error ? reject(error) : resolve());
    });
  }
}

test('health endpoint responds with JSON', async () => {
  await withApi(async base => {
    const response = await fetch(base + '/api/v1/health');
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { status: 'ok', service: 'commerceiq-api' });
  });
});

test('forecast endpoint uses the same moving-average algorithm as Phase 1', async () => {
  await withApi(async base => {
    const response = await fetch(base + '/api/inventory/forecast');
    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(result.source, 'synthetic-demo');
    assert.equal(result.items.length, 3);
    const mouse = result.items.find(item => item.productId === 'p-1');
    assert.equal(mouse.unitsSold, 14);
    assert.equal(mouse.averageDailyDemand, 2);
    assert.equal(mouse.reorderPoint, 11);
    assert.equal(mouse.needsReorder, true);
  });
});

test('forecast endpoint can select one product', async () => {
  await withApi(async base => {
    const response = await fetch(base + '/api/v1/inventory/forecast?productId=p-2');
    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(result.items.length, 1);
    assert.equal(result.items[0].productId, 'p-2');
  });
});

test('unknown product returns a clean 404 response', async () => {
  await withApi(async base => {
    const response = await fetch(base + '/api/v1/inventory/forecast?productId=missing');
    assert.equal(response.status, 404);
    assert.deepEqual(await response.json(), { error: 'Product not found.' });
  });
});

test('empty product ID returns a 400 response', async () => {
  await withApi(async base => {
    const response = await fetch(base + '/api/v1/inventory/forecast?productId=');
    assert.equal(response.status, 400);
    assert.deepEqual(await response.json(), { error: 'Provide a valid productId.' });
  });
});

test('undefined routes are handled', async () => {
  await withApi(async base => {
    const response = await fetch(base + '/api/v1/unknown');
    assert.equal(response.status, 404);
    assert.deepEqual(await response.json(), { error: 'Route not found.' });
  });
});
