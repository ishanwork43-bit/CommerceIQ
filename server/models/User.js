import mongoose from 'mongoose';

// One account owns one shop. Its _id is the shopId on products and sales.
const userSchema = new mongoose.Schema({
  ownerName: { type: String, required: true, trim: true, maxlength: 80 },
  shopName: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ['shopkeeper', 'superadmin'], default: 'shopkeeper', required: true },
  active: { type: Boolean, default: true },
  tokenVersion: { type: Number, default: 0 }
}, { timestamps: true });

userSchema.index({ role: 1 }, { unique: true, partialFilterExpression: { role: 'superadmin' } });

export default mongoose.model('User', userSchema);
