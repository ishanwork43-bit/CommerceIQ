import Product from './models/Product.js';
import SaleRecord from './models/SaleRecord.js';

export async function loadProducts() {
  return Product.find().sort({ name: 1 }).lean();
}

export async function loadSales(productIds, firstDay, lastDay) {
  if (!productIds.length) return [];
  return SaleRecord.find({
    product: { $in: productIds },
    date: {
      $gte: new Date(firstDay + 'T00:00:00.000Z'),
      $lte: new Date(lastDay + 'T23:59:59.999Z')
    }
  }).lean();
}
