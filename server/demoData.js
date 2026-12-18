import { daysAgo } from '../phase-1/js/forecast.js';

// Temporary sample data until the MongoDB models and routes are ready.
// These records are independent of the LocalStorage used by Phase 1.
export const products = [
  { id: 'p-1', name: 'Wireless Mouse', stock: 10, leadTimeDays: 4, safetyStock: 3 },
  { id: 'p-2', name: 'Mechanical Keyboard', stock: 25, leadTimeDays: 5, safetyStock: 4 },
  { id: 'p-3', name: 'USB-C Cable', stock: 6, leadTimeDays: 3, safetyStock: 3 }
];

export const sales = [
  { productId: 'p-1', quantity: 4, date: daysAgo(1) },
  { productId: 'p-1', quantity: 5, date: daysAgo(3) },
  { productId: 'p-1', quantity: 5, date: daysAgo(6) },
  { productId: 'p-2', quantity: 2, date: daysAgo(2) },
  { productId: 'p-3', quantity: 8, date: daysAgo(1) },
  { productId: 'p-3', quantity: 6, date: daysAgo(4) }
];
