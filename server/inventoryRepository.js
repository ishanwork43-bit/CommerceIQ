import { recentSales, reorderChange } from './forecast.js';
import Product from './models/Product.js';
import SaleRecord from './models/SaleRecord.js';

export async function loadProducts(shopId) {
  return Product.find({ shopId, archivedAt: null }).sort({ name: 1 }).lean();
}

export async function recordSale({ shopId, productId, quantity, date }) {
  return Product.db.transaction(async session => {
    const activeProduct = { shopId, _id: productId, archivedAt: null };
    // Check stock in the write itself so competing sales cannot oversell.
    const product = await Product.findOneAndUpdate(
      { ...activeProduct, stock: { $gte: quantity } },
      { $inc: { stock: -quantity } },
      { session, returnDocument: 'after' }
    ).lean();
    if (!product) {
      const exists = await Product.exists(activeProduct).session(session);
      return { error: exists ? 'insufficient_stock' : 'product_not_found' };
    }

    const today = new Date();
    const sales = await recentSales(loadSales, shopId, [product._id], today, session);
    const before = { ...product, stock: product.stock + quantity };
    const sale = new SaleRecord({ shopId, product: product._id, quantity, date });
    await sale.save({ session });
    const reorder = reorderChange(before, product, sales, today, sale);
    return { sale, remainingStock: product.stock, reorder };
  });
}

export async function loadSales(shopId, productIds, firstDay, lastDay, session = null) {
  if (!productIds.length) return [];
  return SaleRecord.find({
    shopId,
    product: { $in: productIds },
    date: {
      $gte: new Date(firstDay + 'T00:00:00.000Z'),
      $lte: new Date(lastDay + 'T23:59:59.999Z')
    }
  }).session(session).lean();
}
