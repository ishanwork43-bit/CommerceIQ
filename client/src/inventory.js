import { addReceivedStock } from '../../phase-1/js/inventory.js';

export function summarize(items) {
  return {
    products: items.length,
    stock: items.reduce((sum, item) => sum + item.stock, 0),
    sold: items.reduce((sum, item) => sum + item.unitsSold, 0),
    alerts: items.filter(item => item.needsReorder)
  };
}

export function stockStatus({ stock, safetyStock }) {
  if (stock === 0) return 'Out of stock';
  if (stock <= safetyStock) return 'Low stock';
  return 'In stock';
}

export function productQuery({ page, limit, search, status, sort, order }) {
  const query = new URLSearchParams({ page, limit, sort, order });
  if (search.trim()) query.set('search', search.trim());
  if (status) query.set('status', status);
  return '/products?' + query;
}

export function restockBody(stock, received) {
  return { expectedStock: stock, stock: addReceivedStock(stock, received) };
}
