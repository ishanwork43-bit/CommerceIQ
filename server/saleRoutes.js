import { publishChange } from './inventoryEvents.js';
import { Router } from 'express';
import { dayKey } from '../phase-1/js/forecast.js';

function parseSaleDate(date) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  if (date < '0001-01-01' || date > dayKey(new Date())) return null;

  // JavaScript can roll an impossible date like February 30 into March.
  const parsed = new Date(date + 'T00:00:00.000Z');
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) return null;
  return parsed;
}

export function createSaleRoutes({ saveSale, adminOnly }) {
  const router = Router();

  router.post('/', adminOnly, async (req, res) => {
    const body = req.body;
    if (!body || typeof body !== 'object' || Array.isArray(body) ||
        Object.keys(body).some(key => !['productId', 'quantity', 'date'].includes(key))) {
      return res.status(400).json({ error: 'Provide only productId, quantity and date.' });
    }
    const { productId, quantity, date } = body;
    if (typeof productId !== 'string' || !/^[0-9a-f]{24}$/i.test(productId)) {
      return res.status(400).json({ error: 'Invalid product ID.' });
    }
    if (!Number.isSafeInteger(quantity) || quantity < 1) {
      return res.status(400).json({ error: 'Quantity must be a positive whole number.' });
    }
    const saleDate = parseSaleDate(date);
    if (!saleDate) {
      return res.status(400).json({ error: 'Use a valid YYYY-MM-DD sale date, today or earlier.' });
    }

    const result = await saveSale({ productId, quantity, date: saleDate });
    if (result.error === 'product_not_found') {
      return res.status(404).json({ error: 'Product not found.' });
    }
    if (result.error === 'insufficient_stock') {
      return res.status(409).json({ error: 'Insufficient stock.' });
    }
    const { sale, remainingStock, reorder } = result;
    publishChange(req, 'sale:recorded', sale.product, reorder);
    return res.status(201).json({
      sale: { id: String(sale._id), productId: String(sale.product), quantity, date },
      remainingStock
    });
  });

  return router;
}
