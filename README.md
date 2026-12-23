# CommerceIQ

**Intelligent E-commerce Operations, Inventory Forecasting & Recommendation Platform**

University-first Backend Engineering project based on **Project #25 — Inventory Reorder Point & Demand Forecasting Tool** from the supplied project ideas.

> **v1.0 — Real-time inventory alerts.** Signed-in admins see stock changes, sales and reorder alerts across open dashboards.

## What problem does it solve?

A small shop owner may know how much stock is left, but not *when to order more*. CommerceIQ records sales and calculates a simple daily demand forecast. It then recommends a reorder threshold using the product's supplier lead time and safety stock.

## Run the React dashboard

Use Node.js 22.12+ or 20.19+ on the 20.x line. Run commands in the project root.
Use a development database for demos. Changes from this client persist in the
database connected to Express. Sales require MongoDB transaction support.

1. Run `npm ci` to install the locked backend and frontend dependencies.
2. For first-time setup, follow [database setup](docs/database-setup.md) and
   [admin setup](docs/auth-and-crud.md). Keep secrets in the private server configuration.
   If these are already configured, use your existing admin account.
3. In one terminal run `npm run api:dev` to start Express on port 4000.
4. In a second terminal run `npm run client:dev` to start Vite. Open the printed
   URL (normally <http://localhost:5173>) and sign in.

Vite forwards `/api` and `/socket.io` to the same Node server. If the backend uses a different port, set
`API_PORT` in the terminal running Vite too. The JWT stays in React memory.
Reloading or logging out clears it. Login accepts five attempts per IP in 15 minutes.

The dashboard totals cover all active products. Sales show **units sold over
seven days**, including today. Search and filters change only the product list.
The status column compares current stock to safety stock. Reorder alerts also
consider recent sales and lead time. **Live** means the dashboard is listening for
updates. After a connection loss, it reconnects and reloads current data. A stale stock adjustment requires another review.

### Demonstrate live updates

Use a disposable local replica set. Open two signed-in windows. Create a product
with 6 units, 4 days of lead time and 1 safety unit. Sell 3 today. The second
window should show 3 left and a reorder point of 3. Restock to 8 to clear the
alert. For an isolated HTTP demo, run `npm run postman:api` with a local
replica set and follow the [Postman desktop steps](docs/api.md#postman-demo).
This separate API uses port 4001 and its own temporary database.
Run one API process. Offline alerts are not replayed.

### Product images

Use **Add product** or **Edit product** to choose a JPEG, PNG or WebP up to
2 MB, 6,000 pixels per side and 24 megapixels in total. Check the preview
and save the form. To delete the photo, select **Remove** and save.
Products without an available image show a box icon.

- Run `npm ci --include=optional` in the project root on the target machine.
  The lockfile pins Multer 2.5.0 and Sharp 0.35.6. Sharp uses native binaries
  specific to the operating system and CPU. Keep optional dependencies enabled
  and use a [supported platform](https://sharp.pixelplumbing.com/install/).
  No separate image processing program is required on platforms with prebuilt binaries.
- The API needs write access to `uploads/products/`. It creates the directory on
  first upload. It stores metadata-free WebP files up to 1,200 pixels per side.
  Git ignores the uploads and Vite build output. No database migration or new
  environment variables are required.
- **Local storage limitation.** Back up the files along with MongoDB. A cloud
  host may discard local files on restart or redeployment, and separate server
  instances usually have separate disks. Persistent shared storage would be
  needed for that setup. Keep the directory private.

See the [image API](docs/api.md#product-images) for permissions, error handling
and cleanup behavior.

### Verify the build

| Command | Purpose |
| --- | --- |
| `npm test` | Run the offline backend and Phase 1 tests |
| `npm run test:client` | Check API requests, totals, inventory status, restocks and query parameters |
| `npm run test:mongo` | Use an isolated database on a running local replica set |
| `npm run build` | Compile the production client into `client/dist` |
| `npm run client:preview` | Preview the built client locally while Express is running |

## Run Phase 1

Requirements: **Node.js 20+**. No packages or API keys required.

```bash
npm run dev
```

Open <http://localhost:5500>. Click **Load sample data** to see a realistic demo, or enter your own products and sales.

To run the full offline test suite after installing dependencies with `npm ci`:

```bash
npm test
```

You can also use VS Code Live Server and open `phase-1/index.html`.

## MongoDB-backed API

Run `npm ci` and follow [database setup](docs/database-setup.md) and
[admin setup](docs/auth-and-crud.md). Sales require a MongoDB replica set or Atlas.
The demo seed is optional.

```bash
npm run db:seed
npm run api:dev
```

Check `http://localhost:4000/api/v1/health`, then [log in](docs/auth-and-crud.md)
and use the bearer token to read products and forecasts. Phase 1 remains separate and uses LocalStorage.

See the [API guide](docs/api.md) for product queries, sale requests and stock adjustments.
`npm test` runs offline. `npm run test:mongo` checks transactions on a local replica set.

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
- JWT-protected product writes and `POST /api/v1/sales` with stock checks, rollback and seven-day forecast updates.

## What comes next

**Phase 1 completion:** Explain and test edge cases; build the optional association-rule (support/confidence/lift) recommendation feature. This is an *extension* — not a replacement for the university algorithm.

**Phase 2:** Deployment remains planned.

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
