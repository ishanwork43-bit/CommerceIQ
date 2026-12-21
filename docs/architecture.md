# Architecture and design

## Phase 1 — Vanilla JavaScript

Browser forms -> app.js -> forecast.js -> DOM reorder alerts
                  |
                  +-> storage.js -> LocalStorage

This is a browser prototype. It never connects to MongoDB.

## Phase 2 — inventory API

Browser/API client -> Express routes -> inventoryRepository -> Mongoose -> MongoDB
                             |
                             +-> forecast.js (same 7-day calculation)

Product fields include SKU, name, stock, leadTimeDays, safetyStock and archivedAt.
SaleRecord model: product reference, quantity, date.

The forecast reads active products and their recent sales. JWT middleware
checks the token and looks up the account on every inventory request. Product
and sale writes also require admin privileges. Login uses a bounded in-memory
limit of five attempts per IP per rolling 15 minutes. A sale uses one MongoDB session for the
conditional stock decrement and sale insert. Manual adjustments match the
last known stock count. Archival timestamps the product and keeps sale references
intact. A null archive filter also matches products created before v0.5.
A seed script adds synthetic example data without overwriting stock.
Database connection must succeed before the HTTP server starts.

Important: API unit tests inject fake data functions to avoid requiring a
database. Run `npm run test:mongo` for live checks on a local replica set.

## Next development milestones

- Owner/staff permissions.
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
