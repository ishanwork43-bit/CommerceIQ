import 'dotenv/config';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDatabase } from '../server/db.js';
import User from '../server/models/User.js';

try {
  if (process.env.NODE_ENV === 'production') throw new Error('Admin bootstrap is disabled in production.');
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || Buffer.byteLength(password, 'utf8') < 12 || Buffer.byteLength(password, 'utf8') > 72) {
    throw new Error('Set ADMIN_EMAIL and an ADMIN_PASSWORD between 12 and 72 UTF-8 bytes in the private .env file.');
  }

  await connectDatabase();
  const exists = await User.exists({ $or: [{ email }, { role: { $in: ['admin', 'superadmin'] } }] });
  if (exists) throw new Error('An admin account with that email already exists.');

  await User.create({ email, passwordHash: await bcrypt.hash(password, 12), role: 'superadmin',
    ownerName: 'Super Admin', shopName: 'CommerceIQ Demo' });
  console.log('Admin created. Clear the temporary admin password from your environment.');
} catch {
  console.error('Could not create admin. Check the database, bootstrap settings and existing accounts.');
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
