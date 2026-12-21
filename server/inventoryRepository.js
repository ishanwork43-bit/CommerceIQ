import Product from './models/Product.js';
import SaleRecord from './models/SaleRecord.js';

export async function loadProducts() {
  return Product.find({ archivedAt: null }).sort({ name: 1 }).lean();
}

export async function recordSale({ productId, quantity, date }) {
  return Product.db.transaction(async session => {
    const activeProduct = { _id: productId, archivedAt: null };
    // Check stock in the write itself so competing sales cannot oversell.
    const product = await Product.findOneAndUpdate(
      { ...activeProduct, stock: { $gte: quantity } },
      { $inc: { stock: -quantity } },
      { session, returnDocument: 'after' }
    );
    if (!product) {
      const exists = await Product.exists(activeProduct).session(session);
      return { error: exists ? 'insufficient_stock' : 'product_not_found' };
    }

    const sale = new SaleRecord({ product: product._id, quantity, date });
    await sale.save({ session });
    return { sale, remainingStock: product.stock };
  });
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
