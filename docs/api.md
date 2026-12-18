# CommerceIQ API — MongoDB milestone

The API now reads Product and SaleRecord documents using Mongoose.
It has **no authentication or write endpoints yet**; use only demo data.

## Run

1. Run `npm install`.
2. Configure your own MongoDB URI in a private `.env` (see [setup](database-setup.md)).
3. Run `npm run db:seed` to insert the synthetic demo dataset.
4. Run `npm run api:dev` and visit the endpoints below.

## GET /api/v1/health

Returns HTTP 200: `{"status":"ok","service":"commerceiq-api"}`.
The server starts only after an initial MongoDB connection.

## GET /api/v1/products

Lists saved products with `id` (MongoDB ObjectId), `sku`, `name`,
`stock`, `leadTimeDays`, and `safetyStock`.

## GET /api/inventory/forecast

Also accessible at `GET /api/v1/inventory/forecast`.
Optional query: `?productId=<MongoDB ObjectId>` (obtain ID from products API).

Returns JSON with `source: "mongodb"`, `forecastDays: 7` and an `items`
array. Each item includes productId, name, stock, unitsSold, averageDailyDemand,
reorderPoint and needsReorder.

- Missing/empty productId value: returns all products or HTTP 400, respectively.
- Unknown productId: HTTP 404.
- Unknown route: HTTP 404.
- Unexpected database error: HTTP 500 with a generic response (no stack trace).

`npm test` checks API behavior using injected fake database functions, plus
Mongoose schema validations. **These tests do not verify the actual MongoDB
connection.** Run the server and test live persistence separately.
