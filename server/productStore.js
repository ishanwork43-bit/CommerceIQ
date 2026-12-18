import Product from './models/Product.js';
import SaleRecord from './models/SaleRecord.js';

export const productStore = {
  findOne: id => Product.findById(id).lean(),
  create: data => Product.create(data),
  update: (id, data) => Product.findByIdAndUpdate(id, { $set: data }, {
    new: true, runValidators: true
  }),
  hasSales: id => SaleRecord.exists({ product: id }),
  remove: id => Product.findByIdAndDelete(id)
};
