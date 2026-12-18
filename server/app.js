import express from 'express';
import { calculateForecast, dayKey, daysAgo, FORECAST_DAYS } from '../phase-1/js/forecast.js';
import { loadProducts, loadSales } from './inventoryRepository.js';

export function createApp({ readProducts = loadProducts, readSales = loadSales } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '20kb' }));

  app.get('/api/v1/health', (req, res) => {
    res.json({ status: 'ok', service: 'commerceiq-api' });
  });

  app.get('/api/v1/products', async (req, res) => {
    const products = await readProducts();
    res.json({ items: products.map(p => ({
      id: String(p._id), sku: p.sku, name: p.name, stock: p.stock,
      leadTimeDays: p.leadTimeDays, safetyStock: p.safetyStock
    })) });
  });

  app.get(['/api/inventory/forecast', '/api/v1/inventory/forecast'], async (req, res) => {
    const productId = req.query.productId;
    if (productId !== undefined && (typeof productId !== 'string' || !productId.trim())) {
      return res.status(400).json({ error: 'Provide a valid productId.' });
    }
    const products = await readProducts();
    const selected = productId
      ? products.filter(p => String(p._id) === productId)
      : products;

    if (productId && !selected.length) return res.status(404).json({ error: 'Product not found.' });

    const today = new Date();
    const records = await readSales(selected.map(p => p._id), daysAgo(FORECAST_DAYS - 1, today), dayKey(today));
    const sales = records.map(r => ({
      productId: String(r.product), quantity: r.quantity,
      date: r.date instanceof Date ? r.date.toISOString().slice(0, 10) : r.date
    }));
    const items = selected.map(p => ({
      productId: String(p._id), name: p.name, stock: p.stock,
      ...calculateForecast({ ...p, id: String(p._id) }, sales, today)
    }));
    res.json({ source: 'mongodb', forecastDays: FORECAST_DAYS, items });
  });

  app.use((req, res) => res.status(404).json({ error: 'Route not found.' }));
  app.use((error, req, res, next) => {
    console.error('API error:', error.message);
    res.status(error.status === 400 ? 400 : 500).json({
      error: error.status === 400 ? 'Invalid JSON request.' : 'Internal server error.'
    });
  });
  return app;
}

export default createApp();
