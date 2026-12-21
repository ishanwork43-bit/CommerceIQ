import Product from './models/Product.js';

function activeProduct(id) {
  return { _id: id, archivedAt: null };
}

export const productStore = {
  findOne: id => Product.findOne(activeProduct(id)).lean(),
  create: data => Product.create(data),
  update(id, changes, expectedStock) {
    const filter = activeProduct(id);
    if (expectedStock !== undefined) filter.stock = expectedStock;
    return Product.findOneAndUpdate(filter, { $set: changes }, {
      returnDocument: 'after', runValidators: true
    });
  },
  archive: id => Product.findOneAndUpdate(activeProduct(id), { $set: { archivedAt: new Date() } })
};
