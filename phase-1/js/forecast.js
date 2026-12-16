// The functions in this file do not touch the DOM or browser storage.
// That makes the important university algorithm easy to test and explain.

export const FORECAST_DAYS = 7;

export function dayKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function daysAgo(numberOfDays, fromDate = new Date()) {
  const day = new Date(fromDate);
  day.setHours(12, 0, 0, 0); // Noon avoids unusual midnight/DST transitions.
  day.setDate(day.getDate() - numberOfDays);
  return dayKey(day);
}

export function calculateForecast(product, sales, today = new Date()) {
  const startDay = daysAgo(FORECAST_DAYS - 1, today);
  const endDay = dayKey(today);

  const unitsSold = sales
    .filter(sale => sale.productId === product.id)
    .filter(sale => sale.date >= startDay && sale.date <= endDay)
    .reduce((total, sale) => total + sale.quantity, 0);

  // Include days with zero sales: 14 units across 7 days means 2/day.
  const averageDailyDemand = unitsSold / FORECAST_DAYS;
  const reorderPoint = Math.ceil(
    averageDailyDemand * product.leadTimeDays + product.safetyStock
  );

  return {
    unitsSold,
    averageDailyDemand,
    reorderPoint,
    needsReorder: product.stock <= reorderPoint
  };
}
