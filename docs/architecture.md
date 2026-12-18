# Architecture and design

## Phase 1 — Vanilla JavaScript

Browser forms -> app.js -> forecast.js -> DOM reorder alerts
                  |
                  +-> storage.js -> LocalStorage

This is a browser prototype. It never connects to MongoDB.

## Phase 2 — database-backed read API

Browser/API client -> Express routes -> inventoryRepository -> Mongoose -> MongoDB
                             |
                             +-> forecast.js (same 7-day calculation)

Product model: SKU, name, stock, leadTimeDays, safetyStock.
SaleRecord model: product reference, quantity, date.

The API reads both collections when a MongoDB connection is configured.
A seed script adds synthetic example data without overwriting stock.
Database connection must succeed before the HTTP server starts.

Important: API unit tests inject fake data functions to avoid requiring a
database. Actual MongoDB connectivity must be tested separately.

## Next development milestones

- JWT authentication with owner/staff permissions.
- Safe server-side sales/restock writes that cannot oversell inventory.
- Multer product image upload.
- React with Context-based reorder alerts.
- Optional analytics and recommendations after the official core.

Never store secrets in Git. Phase 1 browser LocalStorage and Phase 2 MongoDB
remain independent until a future React integration.

## Forecast calculation

Daily demand = units sold in the last 7 calendar days / 7.
Reorder point = ceil(daily demand * supplier lead time + safety stock).
A reorder alert appears when current stock <= reorder point.
This moving average is not a trained machine learning model.
