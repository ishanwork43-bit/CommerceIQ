import test from 'node:test';
import assert from 'node:assert/strict';
import Product from '../server/models/Product.js';
import SaleRecord from '../server/models/SaleRecord.js';

test('Product validates SKU and inventory fields', async () => {
  const product = new Product({ shopId: '507f191e810c19729de86001', sku: 'mou-001', name: 'Wireless Mouse', stock: 10, leadTimeDays: 4, safetyStock: 3 });
  await product.validate();
  assert.equal(product.sku, 'MOU-001');
});

test('Product rejects negative and fractional stock', async () => {
  for (const stock of [-1, 2.5]) {
    await assert.rejects(new Product({ shopId: '507f191e810c19729de86001', sku: 'TEST', name: 'Test', stock, leadTimeDays: 1, safetyStock: 0 }).validate());
  }
});

test('SaleRecord requires valid product and positive quantity', async () => {
  await assert.rejects(new SaleRecord({ shopId: '507f191e810c19729de86001', quantity: 1, date: new Date() }).validate());
  await assert.rejects(new SaleRecord({ shopId: '507f191e810c19729de86001', product: '507f191e810c19729de86001', quantity: 0, date: new Date() }).validate());
  await new SaleRecord({ shopId: '507f191e810c19729de86001', product: '507f191e810c19729de86001', quantity: 2, date: new Date() }).validate();
});
