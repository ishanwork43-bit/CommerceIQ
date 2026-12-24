# CommerceIQ v1.4.1

[Open CommerceIQ](https://commerceiq-xhm9.onrender.com) · [API reference](docs/api.md) · [University checklist](docs/university-compliance.md)

CommerceIQ helps shopkeepers decide when to order more stock. A shop can
still have units on the shelf and run out before its next delivery. CommerceIQ
uses recent sales, supplier lead time and safety stock to flag that risk.

This is Project #25, *Inventory Reorder Point & Demand Forecasting Tool*,
for Chitkara University’s Back End Engineering course (24CAI0303).

![Inventory dashboard with sales, stock and reorder alerts](docs/screenshots/dashboard.webp)

*The demo shop has 41 units in stock and sold 30 units in seven days. Two products need reordering.*

## How it works

1. **Create a shop.** Public signup creates a shopkeeper account with an empty,
   independent inventory. Sign in to manage it.
2. **Add products.** Enter stock, lead time and safety stock. Add a photo,
   search by name or SKU, or filter and sort the product list.
3. **Record sales.** Preview the remaining stock before saving. The server checks
   availability and saves the stock change and sale together.
4. **Plan restocking.** Review alerts and record deliveries. Other sessions
   in the same shop receive live updates.

The Super Admin has a separate inventory and a **User Management** tab to
find, disable and reactivate shopkeepers. Other shops’ inventory stays private.
The theme button switches between light and dark mode and remembers the choice.

## Forecast example

The seven-day moving average includes today and the previous six calendar
days. Days without sales count as zero.

| Calculation | Example |
| --- | --- |
| Daily demand = units sold ÷ 7 | 14 ÷ 7 = 2 units per day |
| Reorder point = daily demand × lead time + safety stock, rounded up | 2 × 4 days + 3 = 11 units |
| Alert when stock is at or below the reorder point | 10 units left, so reorder now |

The product list compares stock with safety stock alone. The forecast also
accounts for sales during delivery. The average cannot anticipate promotions.

## Screenshots

| [Sign in](docs/screenshots/login.webp) | [Create a shop](docs/screenshots/signup.webp) |
| --- | --- |
| ![Login](docs/screenshots/login.webp) | ![Signup](docs/screenshots/signup.webp) |

[Products](docs/screenshots/products.webp) · [Image upload](docs/screenshots/image-upload.webp) ·
[Sale form](docs/screenshots/record-sale.webp) · [Forecast](docs/screenshots/forecast.webp) ·
[Reorder alerts](docs/screenshots/reorder-alerts.webp) · [User Management](docs/screenshots/users.webp) ·
[Dark mode](docs/screenshots/dark.webp) · [Mobile](docs/screenshots/mobile.webp)

These screenshots use local test accounts and synthetic inventory.

## Architecture

**Phase 1** uses HTML, CSS, vanilla JavaScript, the DOM and LocalStorage.
[View the prototype](docs/screenshots/phase-1.webp). Its data stays in the browser.

**Phase 2** uses React, Vite and Context with Node.js, Express, Mongoose and
MongoDB. Both phases use the [same forecast function](phase-1/js/forecast.js).
Multer accepts uploads and Sharp converts validated photos to WebP.

```mermaid
flowchart LR
  UI[React] -->|Inventory requests| API[Express]
  API --> Auth[JWT and shop checks]
  Auth --> Routes[Inventory routes]
  Routes --> DB[(MongoDB via Mongoose)]
  Routes --> Forecast[Seven-day forecast]
  Routes -->|After successful writes| Events[EventEmitter]
  Events --> Socket[Socket.IO shop room]
  Socket -->|Refresh| UI
```

See [architecture](docs/architecture.md) and [Render deployment](docs/deployment.md).

## Run locally

Use Node.js 24 and npm. For Phase 1 alone, run `npm run dev` and open
<http://localhost:5500>. Choose **Load sample data**.

For Phase 2, use a separate development database.

1. Run `npm ci --include=optional` to install the locked packages, including Sharp.
2. Follow [database setup](docs/database-setup.md) for a local replica set
   and private configuration. On a fresh database, [create the Super Admin](docs/auth-and-crud.md).
3. Optionally run `npm run db:seed` to populate the Super Admin’s demo shop.
4. Run `npm run api:dev` and `npm run client:dev` in separate terminals.
   Open the Vite URL, usually <http://localhost:5173>. Sign in or create a shop.

## Tests

| Command | Local result |
| --- | --- |
| `npm test` | 57 backend and Phase 1 tests passed |
| `npm run test:client` | 10 frontend tests passed |
| `npm run test:mongo` | 15 integration tests passed on the [local replica set](docs/database-setup.md#optional-local-replica-set) |
| `npm run build` | Production React build passed |

The [isolated Postman demo](docs/api.md#postman-demo) runs on port 4001.
A local HTTP replay passed all 12 requests and 18 assertions. The student
previously confirmed the same result in Postman Desktop, with zero failures.
