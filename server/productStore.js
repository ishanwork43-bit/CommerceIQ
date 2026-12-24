import Product from './models/Product.js';

export function productStore(shopId) {
  const activeProduct = id => ({ _id: id, shopId, archivedAt: null });

  return {
    async list({ page, limit, search, status, sort, order }) {
      const filter = { shopId, archivedAt: null };
      if (search) {
        // Match the user's text literally, including punctuation like + and (.
        const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const pattern = new RegExp(escaped, 'i');
        filter.$or = [{ name: pattern }, { sku: pattern }];
      }
      if (status === 'out-of-stock') {
        filter.stock = 0;
      } else if (status === 'low-stock') {
        filter.stock = { $gt: 0 };
        filter.$expr = { $lte: ['$stock', '$safetyStock'] };
      } else if (status === 'in-stock') {
        filter.$expr = { $gt: ['$stock', '$safetyStock'] };
      }

      // The unique ID keeps equal names or stock counts in a stable page order.
      const products = await Product.find(filter)
        .sort({ [sort]: order === 'asc' ? 1 : -1, _id: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean();
      const totalRecords = await Product.countDocuments(filter);
      return { products, totalRecords };
    },

    findOne: id => Product.findOne(activeProduct(id)).lean(),
    create: data => Product.create({ ...data, shopId }),
    update(id, changes, expectedStock) {
      const filter = activeProduct(id);
      if (expectedStock !== undefined) filter.stock = expectedStock;
      return Product.findOneAndUpdate(filter, { $set: changes }, {
        returnDocument: 'before', runValidators: true
      }).lean();
    },
    findImage: id => Product.findOne(activeProduct(id)).select('imageName +imageData'),
    // Change the storage flag and bytes together, returning the old local filename for cleanup.
    setImage: (id, imageName, imageData = null) => Product.findOneAndUpdate(
      activeProduct(id), { $set: { imageName, imageStored: Boolean(imageData), imageData } },
      { returnDocument: 'before', runValidators: true }
    ),
    archive: id => Product.findOneAndUpdate(
      activeProduct(id),
      { $set: { archivedAt: new Date(), imageName: null, imageStored: false, imageData: null } },
      { returnDocument: 'before' }
    )
  };
}
