# CommerceIQ API — early Phase 2

The current API uses synthetic in-memory fixtures. It has no database, auth, or
write endpoints yet. Don't send private information to this demo.

## Run

1. Install the dependency: npm install
2. Start the server: npm run api:dev
3. Run all tests: npm test

The Phase 1 site still runs separately using npm run dev on port 5500.

## GET /api/v1/health

Returns HTTP 200:

    {"status":"ok","service":"commerceiq-api"}

## GET /api/inventory/forecast

Also available at GET /api/v1/inventory/forecast.

Query parameter (optional): productId, for example ?productId=p-1.

Returns HTTP 200 with this shape (values based on synthetic data):

    {
      "source": "synthetic-demo",
      "forecastDays": 7,
      "items": [
        {
          "productId": "p-1",
          "name": "Wireless Mouse",
          "stock": 10,
          "unitsSold": 14,
          "averageDailyDemand": 2,
          "reorderPoint": 11,
          "needsReorder": true
        }
      ]
    }

If no productId is given, items contains all three demo products.

## Error handling

- Empty productId: 400 / Provide a valid productId.
- Unknown productId: 404 / Product not found.
- Unrecognized route: 404 / Route not found.
- Server failure: 500 / Internal server error (no stack trace in response).

## Next

Replace server/demoData.js with Mongoose Product and SaleRecord queries.
Add authentication/authorization before creating real inventory write endpoints.
