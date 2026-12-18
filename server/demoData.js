import { daysAgo } from '../phase-1/js/forecast.js';

// Used only by the optional synthetic-data seed script, not the API.
export const products = [
  { id: 'p-1', sku: 'MOU-001', name: 'Wireless Mouse', stock: 10, leadTimeDays: 4, safetyStock: 3 },
  { id: 'p-2', sku: 'KEY-002', name: 'Mechanical Keyboard', stock: 25, leadTimeDays: 5, safetyStock: 4 },
  { id: 'p-3', sku: 'CAB-003', name: 'USB-C Cable', stock: 6, leadTimeDays: 3, safetyStock: 3 }
];
export const sales = [
  { productId: 'p-1', quantity: 4, date: daysAgo(1) },
  { productId: 'p-1', quantity: 5, date: daysAgo(3) },
  { productId: 'p-1', quantity: 5, date: daysAgo(6) },
  { productId: 'p-2', quantity: 2, date: daysAgo(2) },
  { productId: 'p-3', quantity: 8, date: daysAgo(1) },
  { productId: 'p-3', quantity: 6, date: daysAgo(4) }
];
