// Use raw collections so a dry run cannot create model indexes or change timestamps.
import mongoose from 'mongoose';

const args = process.argv.slice(2);
const apply = args.includes('--apply');
const email = process.env.MIGRATION_ADMIN_EMAIL?.trim().toLowerCase();
const uri = process.env.MIGRATION_URI;
let problem = 'Could not open the migration database.';

function check(condition, message) {
  if (!condition) {
    problem = message;
    throw new Error(message);
  }
}

try {
  check(args.every(arg => ['--apply', '--dry-run', '--disable-others'].includes(arg)) &&
    !(apply && args.includes('--dry-run')), 'Use --dry-run or --apply. Optional flag: --disable-others.');
  check(email && uri && process.env.MIGRATION_DB, 'Set MIGRATION_URI, MIGRATION_DB and MIGRATION_ADMIN_EMAIL.');
  await mongoose.connect(uri, { autoCreate: false, autoIndex: false, serverSelectionTimeoutMS: 8000 });
  const db = mongoose.connection.db;
  check(db.databaseName === process.env.MIGRATION_DB && !['test', 'admin', 'config', 'local'].includes(db.databaseName),
    'Specify the intended database in the URI and match MIGRATION_DB.');
  const users = db.collection('users');
  const products = db.collection('products');
  const sales = db.collection('salerecords');
  problem = 'Database operation failed. Keep writes stopped and check the backup and migration guide.';
  const owner = await users.findOne({ email });
  check(owner && ['admin', 'superadmin'].includes(owner.role) && owner.passwordHash,
    'Select an existing legacy admin or the previously migrated Super Admin.');
  const shopId = owner._id;
  check(!await users.findOne({ role: 'superadmin', _id: { $ne: shopId } }), 'A different Super Admin exists.');
  const others = { role: 'admin', _id: { $ne: shopId } };
  const extra = await users.countDocuments(others);
  const productCount = await products.countDocuments();
  const saleCount = await sales.countDocuments();
  const unowned = await products.countDocuments({ shopId: null });
  const unassignedSales = await sales.countDocuments({ shopId: null });
  console.log(apply ? 'Apply' : 'Dry run', { productCount, saleCount, unowned, unassignedSales, extraAdmins: extra });
  check(!extra || !apply || args.includes('--disable-others'),
    'Additional legacy admins found. Review them before using --disable-others.');
  if (owner.role === 'admin') {
    check(productCount === unowned && saleCount === unassignedSales,
      'Mixed ownership found. Review this database manually.');
  } else {
    check(!unowned && !unassignedSales && !extra && owner.shopName === 'CommerceIQ Demo',
      'Unexpected partially migrated data. Review before proceeding.');
  }

  async function validateLinks() {
    const broken = await sales.aggregate([
      { $lookup: { from: 'products', localField: 'product', foreignField: '_id', as: 'matched' } },
      { $unwind: { path: '$matched', preserveNullAndEmptyArrays: true } },
      { $match: { $or: [{ matched: { $exists: false } }, { $expr: { $ne: ['$shopId', '$matched.shopId'] } }] } },
      { $limit: 1 }, { $project: { _id: 1 } }
    ]).hasNext();
    check(!broken, 'A sale has a missing product or mismatched shop.');
  }
  await validateLinks();
  const indexes = await products.indexes();
  const old = indexes.find(index => index.name === 'sku_1');
  check(!old || (old.unique && old.key.sku === 1 && Object.keys(old.key).length === 1),
    'Unexpected SKU index. Review indexes manually.');
  if (apply) {
    // Keep the old uniqueness constraint until all records have a shop.
    await products.createIndex({ shopId: 1, sku: 1 }, { unique: true });
    if (owner.role === 'admin') {
      await mongoose.connection.transaction(async session => {
        const updated = await users.updateOne({ _id: shopId, role: 'admin' }, { $set: {
          role: 'superadmin', shopName: 'CommerceIQ Demo', ownerName: 'Super Admin', active: true, tokenVersion: 0
        } }, { session });
        check(updated.modifiedCount === 1, 'The selected account changed during migration.');
        if (extra) await users.updateMany(others, { $set: {
          role: 'shopkeeper', ownerName: 'Legacy owner', shopName: 'Unassigned shop', active: false, tokenVersion: 0
        } }, { session });
        await products.updateMany({ shopId: null }, { $set: { shopId } }, { session });
        await sales.updateMany({ shopId: null }, { $set: { shopId } }, { session });
        check(await products.countDocuments({ shopId }, { session }) === productCount &&
          await sales.countDocuments({ shopId }, { session }) === saleCount, 'Record counts changed.');
      });
    }
    const current = await users.findOne({ _id: shopId });
    check(current.role === 'superadmin' && current.email === owner.email &&
      current.passwordHash === owner.passwordHash && current.shopName === 'CommerceIQ Demo',
      'Owner verification failed.');
    await validateLinks();
    if (old) await products.dropIndex('sku_1');
    console.log('Migration verified. Shop-specific SKU uniqueness is active.');
  } else {
    console.log('No changes made. Back up the database and stop writes before applying.');
  }
} catch {
  console.error(problem);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
