import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateForecast, daysAgo, FORECAST_DAYS } from '../phase-1/js/forecast.js';

const today = new Date(2026, 11, 17, 12);
const product = { id: 'p1', stock: 10, leadTimeDays: 4, safetyStock: 3 };

const sale = (quantity, daysBack, productId = 'p1') => ({
  productId,
  quantity,
  date: daysAgo(daysBack, today)
});

test('uses a seven-day daily moving average, including days with zero sales', () => {
  const result = calculateForecast(product, [sale(9, 1), sale(5, 6)], today);
  assert.equal(result.unitsSold, 14);
  assert.equal(result.averageDailyDemand, 2);
  assert.equal(result.reorderPoint, 11); // ceil(2 * 4 + 3)
  assert.equal(result.needsReorder, true); // stock 10 <= 11
});

test('does not include sales older than the moving average window', () => {
  const result = calculateForecast(product, [sale(21, 7), sale(7, 0)], today);
  assert.equal(result.unitsSold, 7);
  assert.equal(result.averageDailyDemand, 1);
});

test('includes sales six days ago and excludes sales seven days ago across New Year', () => {
  const sales = [
    { productId: product.id, quantity: 14, date: '2025-12-28' },
    { productId: product.id, quantity: 21, date: '2025-12-27' }
  ];
  const result = calculateForecast(product, sales, new Date(2026, 0, 3, 12));
  assert.equal(result.unitsSold, 14);
  assert.equal(result.averageDailyDemand, 2);
});

test('ignores other products and future-dated entries', () => {
  const result = calculateForecast(product, [sale(50, 1, 'another-product'), sale(3, -1)], today);
  assert.equal(result.unitsSold, 0);
  assert.equal(result.reorderPoint, 3);
});

test('without sales, only safety stock contributes to the threshold', () => {
  const result = calculateForecast({ ...product, stock: 4 }, [], today);
  assert.equal(result.averageDailyDemand, 0);
  assert.equal(result.reorderPoint, 3);
  assert.equal(result.needsReorder, false);
});

test('rounds up fractional reorder points', () => {
  const result = calculateForecast({ ...product, stock: 5, leadTimeDays: 2, safetyStock: 1 }, [sale(4, 0)], today);
  assert.equal(result.reorderPoint, 3); // ceil(4/7 * 2 + 1)
  assert.equal(result.needsReorder, false);
});

test('7-day forecast constant is documented and stable', () => {
  assert.equal(FORECAST_DAYS, 7);
});
