import express from 'express';
import { calculateForecast, dayKey, daysAgo, FORECAST_DAYS } from '../phase-1/js/forecast.js';
import { loadProducts, loadSales, recordSale } from './inventoryRepository.js';
import { authenticateUser, findAuthUser, createToken, hasSafeSecret, requireUser, requireAdmin } from './auth.js';
import { createLoginLimiter } from './loginLimiter.js';
import { createProductRoutes } from './productRoutes.js';
import { createSaleRoutes } from './saleRoutes.js';
import { productStore as defaultProductStore } from './productStore.js';

export function createApp({
  readProducts = loadProducts,
  readSales = loadSales,
  saveSale = recordSale,
  loginUser = authenticateUser,
  findUser = findAuthUser,
  productStore = defaultProductStore,
  jwtSecret = process.env.JWT_SECRET
} = {}) {
  const app = express();
  app.disable('x-powered-by');
  const parseJson = express.json({ limit: '20kb' });

  app.get('/api/v1/health', (req, res) => {
    res.json({ status: 'ok', service: 'commerceiq-api' });
  });

  app.post('/api/v1/auth/login', createLoginLimiter(), parseJson, async (req, res) => {
    if (!hasSafeSecret(jwtSecret)) {
      return res.status(503).json({ error: 'Authentication is not configured.' });
    }
    const { email, password } = req.body || {};
    if (typeof email !== 'string' || typeof password !== 'string' ||
        email.length > 254 || password.length > 128 || !email.trim() || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const user = await loginUser(email.trim().toLowerCase(), password);
    if (!user || user.role !== 'admin') {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    return res.json({ accessToken: createToken(user, jwtSecret), tokenType: 'Bearer', expiresIn: 3600 });
  });

  const forecasts = ['/api/inventory/forecast', '/api/v1/inventory/forecast'];
  app.use(['/api/v1/products', '/api/v1/sales', ...forecasts], requireUser(jwtSecret, findUser), parseJson);

  app.get('/api/v1/products', async (req, res) => {
    const products = await readProducts();
    res.json({ items: products.map(p => ({
      id: String(p._id), sku: p.sku, name: p.name, stock: p.stock,
      leadTimeDays: p.leadTimeDays, safetyStock: p.safetyStock
    })) });
  });

  app.use('/api/v1/products', createProductRoutes({ store: productStore, adminOnly: requireAdmin }));
  app.use('/api/v1/sales', createSaleRoutes({ saveSale, adminOnly: requireAdmin }));

  app.get(forecasts, async (req, res) => {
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
    if (error.type === 'entity.too.large') {
      return res.status(413).json({ error: 'Request body too large.' });
    }
    if (error.status === 400) {
      return res.status(400).json({ error: 'Invalid JSON request.' });
    }
    // Parser and database errors can contain request data or credentials.
    console.error('Unexpected API error.');
    return res.status(500).json({ error: 'Internal server error.' });
  });
  return app;
}

export default createApp();
