# CommerceIQ

**Intelligent E-commerce Operations, Inventory Forecasting & Recommendation Platform**

University-first Backend Engineering project based on **Project #25 — Inventory Reorder Point & Demand Forecasting Tool** from the supplied project ideas.

> Current status: **Phase 1 and MongoDB-backed forecast API work; admin JWT login and protected Product CRUD are now implemented in code.** These new routes still need local tests and live Atlas verification. React, sales write APIs and recommendations are pending.

## What problem does it solve?

A small shop owner may know how much stock is left, but not *when to order more*. CommerceIQ records sales and calculates a simple daily demand forecast. It then recommends a reorder threshold using the product's supplier lead time and safety stock.

We will later add a secure backend, order management, business analytics, and explainable product-bundle recommendations. We are deliberately not building everything at once.

## Run Phase 1

Requirements: **Node.js 20+**. No packages or API keys required.

```bash
npm run dev
```

Open <http://localhost:5500>. Click **Load sample data** to see a realistic demo, or enter your own products and sales.

To run the pure-logic tests:

```bash
npm test
```

You can also use VS Code Live Server and open `phase-1/index.html`.

## MongoDB-backed API — early Phase 2

Run `npm install`, set up a local MongoDB or Atlas database, and copy
`.env.example` to a private `.env` with your own `MONGODB_URI` (never commit credentials).

```bash
npm run db:seed
npm run api:dev
```

Check `http://localhost:4000/api/v1/products` and
`http://localhost:4000/api/inventory/forecast`.
Both read MongoDB data. Phase 1 remains separate and uses LocalStorage.

Run `npm test` after installing. API tests use injected data and **do not** prove
that a real MongoDB connection works. Verify the running API with your database.

See [database setup](docs/database-setup.md), [API notes](docs/api.md), and the new [admin + CRUD guide](docs/auth-and-crud.md).

## What works today

- Add products with SKU, stock, supplier lead time, and safety stock.
- Record a dated sale; on-hand inventory decreases, and a sale record is saved.
- Restock existing products; quantities are validated, saved to LocalStorage, and reflected in reorder alerts.
- Prevent duplicate SKUs, invalid quantities, and selling more units than available.
- Store Phase 1 data in browser LocalStorage.
- Compute a **7-day moving average** of units sold per day, including days with zero sales.
- Compute **reorder point = ceil(average daily demand × lead time + safety stock)**.
- Mark products that have reached or fallen below the reorder point.
- Load synthetic example data and clear the demo when needed.
- Express product CRUD APIs with admin JWT protection, input validation and a sales-history delete guard (local verification pending).

## What comes next

**Phase 1 completion:** Explain and test edge cases; build the optional association-rule (support/confidence/lift) recommendation feature. This is an *extension* — not a replacement for the university algorithm.

**Phase 2:** JWT-protected product CRUD code is added. Next: sales write APIs with stock safety, Multer uploads, and React with Context alerts. Order processing, analytics, tests and deployment follow once the university core is stable.

See [University compliance](docs/university-compliance.md), [requirements](docs/requirements.md) and [architecture](docs/architecture.md).

## An example you should be able to explain in viva

In the last seven days, suppose a product sold 14 units. Average daily demand = `14 / 7 = 2`. Supplier lead time is 4 days, with 3 units of safety stock.

`Reorder point = ceil(2 × 4 + 3) = 11 units`.

If current stock is 10, the product needs a reorder warning. This is a simple historical moving average, **not a trained ML model**.

## Academic integrity and ownership

This is an AI-assisted starter, **not a substitute for personal understanding**. Run it, change a small feature yourself, manually check the algorithm with your own numbers, and explain each function. Keep real commit history and an honest [learning log](docs/learning-log.md). Never fabricate contribution evidence or call planned features "done".

## Faculty questions to confirm

1. Is extending official Project #25 as CommerceIQ accepted?
2. Can this project be submitted individually? The marking notice discusses teams of 3–4 but does not explicitly decide this case.
3. What stage and dates are expected for CA1 and CA2?
4. Which advanced syllabus items must be demonstrated inside this project?
