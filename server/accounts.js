import bcrypt from 'bcryptjs';
import { Router } from 'express';
import User from './models/User.js';

export async function register(req, res) {
  const fields = ['ownerName', 'shopName', 'email', 'password', 'confirmPassword'];
  const body = req.body;
  if (!body || Object.keys(body).length !== fields.length ||
      !fields.every(field => typeof body[field] === 'string')) {
    return res.status(400).json({ error: 'Provide only the five registration fields.' });
  }
  const ownerName = body.ownerName.trim();
  const shopName = body.shopName.trim();
  const email = body.email.trim().toLowerCase();
  if (!ownerName || ownerName.length > 80 || !shopName || shopName.length > 100) {
    return res.status(400).json({ error: 'Enter an owner name up to 80 characters and a shop name up to 100.' });
  }
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'Enter a valid email address.' });
  }
  if (body.password.trim().length < 12 || Buffer.byteLength(body.password) > 72) {
    return res.status(400).json({ error: 'Use at least 12 characters and at most 72 bytes for your password.' });
  }
  if (body.password !== body.confirmPassword) {
    return res.status(400).json({ error: 'Passwords do not match.' });
  }

  const passwordHash = await bcrypt.hash(body.password, 12);
  try {
    await User.create({ ownerName, shopName, email, passwordHash, role: 'shopkeeper' });
    res.status(201).json({ message: 'Shop registered. Sign in to continue.' });
  } catch (error) {
    if (error.code !== 11000) throw error;
    res.status(409).json({ error: 'This email is already registered.' });
  }
}

export const accounts = Router();

accounts.use((req, res, next) => {
  if (req.user.role !== 'superadmin') return res.status(403).json({ error: 'Super Admin access required.' });
  next();
});

accounts.get('/', async (req, res) => {
  const { search = '', page = '1', limit = '10' } = req.query;
  if (Object.keys(req.query).some(key => !['search', 'page', 'limit'].includes(key)) ||
      typeof search !== 'string' || search.length > 100 || search.includes('\0') ||
      typeof page !== 'string' || !/^[1-9]\d*$/.test(page) ||
      typeof limit !== 'string' || !/^[1-9]\d*$/.test(limit) || Number(limit) > 100 ||
      !Number.isSafeInteger(Number(page) * Number(limit))) {
    return res.status(400).json({ error: 'Invalid search or page.' });
  }

  const shops = { role: 'shopkeeper' };
  const filter = { ...shops };
  if (search.trim()) {
    const pattern = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ ownerName: pattern }, { shopName: pattern }, { email: pattern }];
  }
  const [items, totalRecords, total, active] = await Promise.all([
    User.find(filter).select('ownerName shopName email createdAt active')
      .sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(Number(limit)).lean(),
    User.countDocuments(filter),
    User.countDocuments(shops),
    User.countDocuments({ ...shops, active: true })
  ]);
  res.set('Cache-Control', 'no-store').json({
    items, counts: { total, active, disabled: total - active },
    pagination: { currentPage: Number(page), totalPages: Math.ceil(totalRecords / limit), totalRecords }
  });
});

accounts.patch('/:id', async (req, res) => {
  const { id } = req.params;
  if (!/^[a-f0-9]{24}$/i.test(id) || typeof req.body?.active !== 'boolean' || Object.keys(req.body).length !== 1) {
    return res.status(400).json({ error: 'Provide an account ID and an active status.' });
  }
  if (id.toLowerCase() === req.shopId) return res.status(403).json({ error: 'You cannot change your own status.' });
  const { active } = req.body;
  const update = { $set: { active } };
  // A disabled account's old tokens must stay invalid after reactivation.
  if (!active) update.$inc = { tokenVersion: 1 };
  const user = await User.findOneAndUpdate({ _id: id, role: 'shopkeeper' }, update);
  if (!user) return res.status(404).json({ error: 'Shopkeeper not found.' });
  if (!active) req.app.locals.inventoryEvents.emit('account:disabled', String(user._id));
  res.status(204).end();
});
