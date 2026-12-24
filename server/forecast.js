import { calculateForecast, dayKey, daysAgo, FORECAST_DAYS } from '../phase-1/js/forecast.js';

function formatSale(record) {
  return {
    productId: String(record.product), quantity: record.quantity,
    date: record.date instanceof Date ? record.date.toISOString().slice(0, 10) : record.date
  };
}

export async function recentSales(readSales, shopId, ids, today, session) {
  const records = await readSales(shopId, ids, daysAgo(FORECAST_DAYS - 1, today), dayKey(today), session);
  return records.map(formatSale);
}

export function reorderChange(before, after, sales, today, sale) {
  const id = String(after._id);
  const wasLow = before ? calculateForecast({ ...before, id }, sales, today).needsReorder : false;
  const updatedSales = sale ? [...sales, formatSale(sale)] : sales;
  const { needsReorder, reorderPoint } = calculateForecast({ ...after, id }, updatedSales, today);
  if (wasLow === needsReorder) return null;
  return { name: after.name, stock: after.stock, needsReorder, reorderPoint };
}
