import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDatabase } from '../server/db.js';
import User from '../server/models/User.js';
import Product from '../server/models/Product.js';
import SaleRecord from '../server/models/SaleRecord.js';
import { sampleState } from '../phase-1/js/storage.js';

try {
  if (process.env.NODE_ENV === 'production') throw new Error('Demo seeding is disabled in production.');
  await connectDatabase();
  const admin = await User.findOne({ role: 'superadmin' });
  if (!admin) throw new Error('Create the Super Admin first.');
  const shopId = admin._id;
  await Product.init();
  await SaleRecord.init();

  const { products, sales } = sampleState();
  const ids = new Map();
  for (const p of products) {
    const item = await Product.findOneAndUpdate(
      { shopId, sku: p.sku },
      { $setOnInsert: { sku: p.sku, name: p.name, stock: p.stock, leadTimeDays: p.leadTimeDays, safetyStock: p.safetyStock } },
      { upsert: true, returnDocument: 'after', runValidators: true }
    );
    ids.set(p.id, item._id);
  }

  for (let i = 0; i < sales.length; i++) {
    const sale = sales[i];
    await SaleRecord.updateOne(
      { shopId, demoKey: 'commerceiq-sample-' + (i + 1) },
      { $setOnInsert: {
        product: ids.get(sale.productId), quantity: sale.quantity,
        date: new Date(sale.date + 'T00:00:00.000Z'),
        demoKey: 'commerceiq-sample-' + (i + 1)
      } },
      { upsert: true, runValidators: true }
    );
  }
  console.log('Sample data is ready in MongoDB. Re-running will not duplicate it.');
} catch {
  console.error('Could not seed database. Check the development database and environment.');
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
