import { Router } from 'express';
import { productStore as defaultStore } from './productStore.js';

const productIdPattern = /^[0-9a-f]{24}$/i;
const fields = ['sku', 'name', 'stock', 'leadTimeDays', 'safetyStock'];

function present(product) {
  return {
    id: String(product._id), sku: product.sku, name: product.name,
    stock: product.stock, leadTimeDays: product.leadTimeDays,
    safetyStock: product.safetyStock
  };
}

function validateInput(body, partial = false) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Provide a product object.' };
  }
  const keys = Object.keys(body);
  if (!keys.length || keys.some(key => !fields.includes(key))) {
    return { error: 'Only sku, name, stock, leadTimeDays and safetyStock are allowed.' };
  }
  if (!partial && fields.some(field => !Object.hasOwn(body, field))) {
    return { error: 'All five product fields are required.' };
  }
  const data = { ...body };
  if (Object.hasOwn(data, 'sku')) {
    if (typeof data.sku !== 'string') return { error: 'SKU must be text.' };
    data.sku = data.sku.trim().toUpperCase();
    if (!/^[A-Z0-9-]{2,24}$/.test(data.sku)) return { error: 'SKU must be 2–24 letters, numbers or hyphens.' };
  }
  if (Object.hasOwn(data, 'name')) {
    if (typeof data.name !== 'string') return { error: 'Name must be text.' };
    data.name = data.name.trim();
    if (data.name.length < 1 || data.name.length > 60) return { error: 'Name must be 1–60 characters.' };
  }
  for (const [key, min, max] of [['stock', 0, Number.MAX_SAFE_INTEGER], ['leadTimeDays', 1, 365], ['safetyStock', 0, Number.MAX_SAFE_INTEGER]]) {
    if (Object.hasOwn(data, key) && (!Number.isSafeInteger(data[key]) || data[key] < min || data[key] > max)) {
      return { error: `${key} must be a whole number from ${min} to ${max}.` };
    }
  }
  return { data };
}

function sendDatabaseError(error, res, next) {
  if (error.code === 11000) return res.status(409).json({ error: 'SKU already exists.' });
  if (error.name === 'ValidationError' || error.name === 'CastError') {
    return res.status(400).json({ error: 'Invalid product data.' });
  }
  return next(error);
}

export function createProductRoutes({ store = defaultStore, adminOnly }) {
  const router = Router();

  router.get('/:id', async (req, res) => {
    if (!productIdPattern.test(req.params.id)) return res.status(400).json({ error: 'Invalid product ID.' });
    const product = await store.findOne(req.params.id);
    if (!product) return res.status(404).json({ error: 'Product not found.' });
    return res.json({ product: present(product) });
  });

  router.post('/', adminOnly, async (req, res, next) => {
    const { data, error } = validateInput(req.body);
    if (error) return res.status(400).json({ error });
    try {
      const product = await store.create(data);
      return res.status(201).json({ product: present(product) });
    } catch (failure) { return sendDatabaseError(failure, res, next); }
  });

  router.patch('/:id', adminOnly, async (req, res, next) => {
    if (!productIdPattern.test(req.params.id)) return res.status(400).json({ error: 'Invalid product ID.' });
    const { data, error } = validateInput(req.body, true);
    if (error) return res.status(400).json({ error });
    try {
      const product = await store.update(req.params.id, data);
      if (!product) return res.status(404).json({ error: 'Product not found.' });
      return res.json({ product: present(product) });
    } catch (failure) { return sendDatabaseError(failure, res, next); }
  });

  router.delete('/:id', adminOnly, async (req, res) => {
    if (!productIdPattern.test(req.params.id)) return res.status(400).json({ error: 'Invalid product ID.' });
    const product = await store.findOne(req.params.id);
    if (!product) return res.status(404).json({ error: 'Product not found.' });
    if (await store.hasSales(req.params.id)) {
      return res.status(409).json({ error: 'Cannot delete a product with sales history.' });
    }
    const removed = await store.remove(req.params.id);
    if (!removed) return res.status(404).json({ error: 'Product not found.' });
    return res.status(204).end();
  });

  return router;
}
