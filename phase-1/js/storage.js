import { daysAgo } from './forecast.js';

const STORAGE_KEY = 'commerceiq.phase1.v1';

export function loadState() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (!saved) return { products: [], sales: [] };

  try {
    const data = JSON.parse(saved);
    if (!Array.isArray(data.products) || !Array.isArray(data.sales)) {
      throw new Error('Stored data has the wrong shape');
    }
    return data;
  } catch {
    throw new Error('Could not read saved CommerceIQ data. Clear this site’s LocalStorage to reset it.');
  }
}

export function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function clearState() {
  localStorage.removeItem(STORAGE_KEY);
}

export function sampleState() {
  // Example dates are relative to today so the 7-day forecast stays useful.
  // Current stock is the stock remaining AFTER the example historic sales.
  return {
    products: [
      { id: 'p-1', sku: 'MOU-001', name: 'Wireless Mouse', stock: 10, leadTimeDays: 4, safetyStock: 3 },
      { id: 'p-2', sku: 'KEY-002', name: 'Mechanical Keyboard', stock: 25, leadTimeDays: 5, safetyStock: 4 },
      { id: 'p-3', sku: 'CAB-003', name: 'USB-C Cable', stock: 6, leadTimeDays: 3, safetyStock: 3 }
    ],
    sales: [
      { id: 's-1', productId: 'p-1', quantity: 4, date: daysAgo(1) },
      { id: 's-2', productId: 'p-1', quantity: 5, date: daysAgo(3) },
      { id: 's-3', productId: 'p-1', quantity: 5, date: daysAgo(6) },
      { id: 's-4', productId: 'p-2', quantity: 2, date: daysAgo(2) },
      { id: 's-5', productId: 'p-3', quantity: 8, date: daysAgo(1) },
      { id: 's-6', productId: 'p-3', quantity: 6, date: daysAgo(4) }
    ]
  };
}
