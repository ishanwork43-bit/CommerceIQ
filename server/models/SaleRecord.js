import mongoose from 'mongoose';

const saleRecordSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  quantity: { type: Number, required: true, min: 1, validate: [Number.isSafeInteger, 'Use a whole number'] },
  date: { type: Date, required: true },
  demoKey: { type: String, unique: true, sparse: true }
}, { timestamps: true });

saleRecordSchema.index({ product: 1, date: -1 });
export default mongoose.model('SaleRecord', saleRecordSchema);
