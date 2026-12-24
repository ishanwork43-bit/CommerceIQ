import mongoose from 'mongoose';

export const maxImageBytes = 256 * 1024;

const wholeNumber = value => Number.isSafeInteger(value);
const productSchema = new mongoose.Schema({
  shopId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
  imageStored: { type: Boolean, default: false },
  imageData: {
    type: Buffer, select: false,
    // Mongoose update validators can receive BSON Binary instead of a Node Buffer.
    validate: bytes => !bytes || (Buffer.isBuffer(bytes) ? bytes.length : bytes.length()) <= maxImageBytes
  },
  imageName: { type: String, default: null },
  archivedAt: { type: Date, default: null },
  sku: { type: String, required: true, trim: true, uppercase: true, maxlength: 24 },
  name: { type: String, required: true, trim: true, maxlength: 60 },
  stock: { type: Number, required: true, min: 0, validate: [wholeNumber, 'Use a whole number'] },
  leadTimeDays: { type: Number, required: true, min: 1, max: 365, validate: [wholeNumber, 'Use a whole number'] },
  safetyStock: { type: Number, required: true, min: 0, validate: [wholeNumber, 'Use a whole number'] }
}, { timestamps: true });

productSchema.index({ shopId: 1, sku: 1 }, { unique: true });

export default mongoose.model('Product', productSchema);
