# CommerceIQ

**Intelligent E-commerce Operations, Inventory Forecasting & Recommendation Platform**

University-first Backend Engineering project based on **Project #25 — Inventory Reorder Point & Demand Forecasting Tool** from the supplied project ideas.

> Current status: **Phase 1 works; Phase 2 Express API started with synthetic demo data**. MongoDB, JWT, React, recommendations and other advanced services are **planned, not implemented**.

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

## Try the Express API (early Phase 2)

Install the backend dependency once:

    npm install

Start the API server in a second Terminal:

    npm run api:dev

Open <http://localhost:4000/api/v1/health> to check the server, or
<http://localhost:4000/api/inventory/forecast> to view the demand forecasts.

Example filtered request: <http://localhost:4000/api/v1/inventory/forecast?productId=p-1>.

The forecast API **currently uses synthetic server-side sample data**, not browser LocalStorage
and not MongoDB. This is an initial HTTP/API milestone, **not a finished MERN backend**.

After installing dependencies, run:

    npm test

The install creates a package-lock.json file; keep and commit it for reproducible installs.

See [API notes](docs/api.md) for routes, sample output and error cases.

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
- Express health + read-only forecast endpoints backed by separate **synthetic** server fixtures (not MongoDB yet).

## What comes next

**Phase 1 completion:** Explain and test edge cases; build the optional association-rule (support/confidence/lift) recommendation feature. This is an *extension* — not a replacement for the university algorithm.

**Phase 2:** Connect the working read-only Express forecast API to MongoDB/Mongoose `Product` and `SaleRecord`, then add JWT authentication, Multer product images, and React (including Context-based alerts). Order processing, analytics, tests and deployment follow once the university core is stable.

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
