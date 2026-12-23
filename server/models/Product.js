import mongoose from 'mongoose';

const wholeNumber = value => Number.isSafeInteger(value);
const productSchema = new mongoose.Schema({
  imageName: { type: String, default: null },
  archivedAt: { type: Date, default: null },
  sku: { type: String, required: true, trim: true, uppercase: true, unique: true, maxlength: 24 },
  name: { type: String, required: true, trim: true, maxlength: 60 },
  stock: { type: Number, required: true, min: 0, validate: [wholeNumber, 'Use a whole number'] },
  leadTimeDays: { type: Number, required: true, min: 1, max: 365, validate: [wholeNumber, 'Use a whole number'] },
  safetyStock: { type: Number, required: true, min: 0, validate: [wholeNumber, 'Use a whole number'] }
}, { timestamps: true });

export default mongoose.model('Product', productSchema);
