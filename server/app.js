import express from 'express';
import { calculateForecast } from '../phase-1/js/forecast.js';
import { products, sales } from './demoData.js';

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '20kb' }));

app.get('/api/v1/health', (req, res) => {
  res.json({ status: 'ok', service: 'commerceiq-api' });
});

// The unversioned path also matches Project #25's specified forecast endpoint.
app.get(['/api/inventory/forecast', '/api/v1/inventory/forecast'], (req, res) => {
  const productId = req.query.productId;
  if (productId !== undefined && (typeof productId !== 'string' || !productId.trim())) {
    return res.status(400).json({ error: 'Provide a valid productId.' });
  }

  const selected = productId
    ? products.filter(product => product.id === productId)
    : products;

  if (productId && selected.length === 0) {
    return res.status(404).json({ error: 'Product not found.' });
  }

  const items = selected.map(product => ({
    productId: product.id,
    name: product.name,
    stock: product.stock,
    ...calculateForecast(product, sales)
  }));

  return res.json({ source: 'synthetic-demo', forecastDays: 7, items });
});

app.use((req, res) => {
  res.status(404).json({ error: 'Route not found.' });
});

// Express error middleware always takes four arguments, even when next is unused.
app.use((error, req, res, next) => {
  console.error('API error:', error.message);
  res.status(error.status === 400 ? 400 : 500).json({
    error: error.status === 400 ? 'Invalid JSON request.' : 'Internal server error.'
  });
});

export default app;
