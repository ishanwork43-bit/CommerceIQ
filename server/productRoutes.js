import { recentSales, reorderChange } from './forecast.js';
import { publishChange } from './inventoryEvents.js';
import { Router } from 'express';
import { addImageRoutes, removeImage } from './productImages.js';
import { productStore } from './productStore.js';

const productIdPattern = /^[0-9a-f]{24}$/i;
const fields = ['sku', 'name', 'stock', 'leadTimeDays', 'safetyStock'];

function present(product) {
  return {
    id: String(product._id), sku: product.sku, name: product.name,
    stock: product.stock, leadTimeDays: product.leadTimeDays,
    safetyStock: product.safetyStock, hasImage: Boolean(product.imageName || product.imageStored)
  };
}

function parseListQuery(query) {
  const allowed = ['page', 'limit', 'search', 'status', 'sort', 'order'];
  for (const [key, value] of Object.entries(query)) {
    if (!allowed.includes(key) || typeof value !== 'string') {
      return { error: 'Unknown or repeated product query parameter.' };
    }
  }

  const { page = '1', limit = '10', search, status, sort = 'name', order = 'asc' } = query;
  if (!/^[1-9]\d*$/.test(limit) || Number(limit) > 100) {
    return { error: 'Limit must be a whole number from 1 to 100.' };
  }
  if (!/^[1-9]\d*$/.test(page) || !Number.isSafeInteger(Number(page) * Number(limit))) {
    return { error: 'Page must be a positive whole number within the supported range.' };
  }
  if (search !== undefined && (!search.trim() || search.length > 60 || search.includes('\0'))) {
    return { error: 'Search must contain 1 to 60 characters of text.' };
  }
  if (status !== undefined && !['in-stock', 'low-stock', 'out-of-stock'].includes(status)) {
    return { error: 'Status must be in-stock, low-stock or out-of-stock.' };
  }
  if (!['name', 'stock'].includes(sort) || !['asc', 'desc'].includes(order)) {
    return { error: 'Sort by name or stock in asc or desc order.' };
  }
  return { data: { page: Number(page), limit: Number(limit), search: search?.trim(), status, sort, order } };
}

function validateInput(body, partial = false) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Provide a product object.' };
  }
  const keys = Object.keys(body);
  const allowed = partial ? [...fields, 'expectedStock'] : fields;
  if (!keys.length || keys.some(key => !allowed.includes(key))) {
    return { error: 'Provide one or more valid product fields.' };
  }
  if (partial && Object.hasOwn(body, 'stock') !== Object.hasOwn(body, 'expectedStock')) {
    return { error: 'Provide stock and expectedStock together for a stock adjustment.' };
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
  for (const [key, min, max] of [
    ['stock', 0, Number.MAX_SAFE_INTEGER],
    ['expectedStock', 0, Number.MAX_SAFE_INTEGER],
    ['leadTimeDays', 1, 365],
    ['safetyStock', 0, Number.MAX_SAFE_INTEGER]
  ]) {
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

export function createProductRoutes({ store, imageDirectory, readSales, storeInMongo }) {
  const router = Router();
  router.use((req, res, next) => {
    req.products = store ?? productStore(req.shopId);
    next();
  });
  addImageRoutes(router, { imageDirectory, storeInMongo });

  router.get('/', async (req, res) => {
    const { data, error } = parseListQuery(req.query);
    if (error) return res.status(400).json({ error });

    const { products, totalRecords } = await req.products.list(data);
    const { page, limit } = data;
    return res.json({
      items: products.map(present),
      pagination: { currentPage: page, limit, totalRecords, totalPages: Math.ceil(totalRecords / limit) }
    });
  });

  router.get('/:id', async (req, res) => {
    if (!productIdPattern.test(req.params.id)) return res.status(400).json({ error: 'Invalid product ID.' });
    const product = await req.products.findOne(req.params.id);
    if (!product) return res.status(404).json({ error: 'Product not found.' });
    return res.json({ product: present(product) });
  });

  router.post('/', async (req, res, next) => {
    const { data, error } = validateInput(req.body);
    if (error) return res.status(400).json({ error });
    try {
      const product = await req.products.create(data);
      const reorder = reorderChange(null, { ...data, _id: product._id }, [], new Date());
      publishChange(req, 'product:created', product._id, reorder);
      return res.status(201).json({ product: present(product) });
    } catch (failure) { return sendDatabaseError(failure, res, next); }
  });

  router.patch('/:id', async (req, res, next) => {
    if (!productIdPattern.test(req.params.id)) return res.status(400).json({ error: 'Invalid product ID.' });
    const { data, error } = validateInput(req.body, true);
    if (error) return res.status(400).json({ error });
    try {
      const { expectedStock, ...changes } = data;
      const affectsForecast = ['stock', 'safetyStock', 'leadTimeDays'].some(key => key in changes);
      const today = new Date();
      const sales = affectsForecast ? await recentSales(readSales, req.shopId, [req.params.id], today) : [];
      const previous = await req.products.update(req.params.id, changes, expectedStock);
      if (!previous && expectedStock !== undefined && await req.products.findOne(req.params.id)) {
        return res.status(409).json({ error: 'Stock changed. Reload the product before adjusting stock.' });
      }
      if (!previous) return res.status(404).json({ error: 'Product not found.' });
      const product = { ...previous, ...changes };
      const reorder = affectsForecast ? reorderChange(previous, product, sales, today) : null;
      const type = previous.stock !== product.stock ? 'stock:updated' : 'product:updated';
      publishChange(req, type, product._id, reorder);
      return res.json({ product: present(product) });
    } catch (failure) { return sendDatabaseError(failure, res, next); }
  });

  router.delete('/:id', async (req, res) => {
    if (!productIdPattern.test(req.params.id)) return res.status(400).json({ error: 'Invalid product ID.' });
    const archived = await req.products.archive(req.params.id);
    if (!archived) return res.status(404).json({ error: 'Product not found.' });
    publishChange(req, 'product:archived', archived._id);
    await removeImage(archived, imageDirectory);
    return res.status(204).end();
  });

  return router;
}
