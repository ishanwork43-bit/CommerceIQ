# Architecture and design choices

## Phase 1 — browser prototype

```
Browser form --> app.js --> forecast.js (pure calculations)
                   |
                   +--> storage.js --> LocalStorage
                   |
                   +--> DOM tables, totals and reorder warnings
```

We separate forecast calculations from UI code so the algorithm can be tested without a browser. The browser holds all Phase 1 data. **This is not secure multi-user storage.** Do not use real customer information.

## Phase 2 — current Express API milestone

    GET /api/v1/health -----------------> Express app health response
    GET /api/inventory/forecast --------> Express app -> Phase 1 pure forecast function
                                                       |
                                                       +--> synthetic server fixtures

The API currently uses demo arrays in server/demoData.js, **not MongoDB**. The backend
reuses the pure Phase 1 forecast logic for a consistent seven-day moving average.
This is temporary; migrate the source of product and sale records to MongoDB next.
The browser's LocalStorage data does **not** sync with this demo API yet.

## Planned remaining Phase 2 work

```
React dashboard --> Express REST API --> Mongoose --> MongoDB
      |                 |
   Auth/alerts         +-- JWT auth + authorization + validation
                        +-- inventory forecast service
                        +-- image upload with Multer
                        +-- server-calculated sales/orders
```

Product fields planned: SKU, name, current stock, supplier lead time (days), safety stock, unit cost/price, image path. SaleRecord: product ID, quantity, calendar date. Additional order management will only be added after official Project #25 features are reliable.

## Why a 7-day moving average?

Simple to explain and reproduce on paper. For product P:

1. Look at the last seven **calendar days**, including today.
2. Add the number of units sold on those dates (days without sales count as zero).
3. Divide by seven to get average daily demand.
4. `reorderPoint = ceil(averageDailyDemand × leadTimeDays + safetyStock)`.
5. Flag when `currentStock <= reorderPoint`.

This is a baseline forecast, not an AI model, and it can be inaccurate for seasonal products. We may later compare 7-day vs 14-day windows; that would be a conscious product decision, not an untested claim.

## Safe-data and integrity notes

- Phase 1: validate sale quantity and product stock in JS; users can still edit browser storage. It is only a prototype.
- Phase 2: all trusted stock changes and pricing will happen server-side; concurrency tests will verify that orders never oversell stock.
- Use synthetic data for examples and mark it as sample data.
