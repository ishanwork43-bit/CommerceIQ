# CommerceIQ v1.4

[Open the live v1.3 dashboard](https://commerceiq-xhm9.onrender.com) · Admin login required

CommerceIQ helps a shop decide when to order more stock. It is based on
**Project #25 — Inventory Reorder Point & Demand Forecasting Tool** for
Chitkara University's Back End Engineering course (24CAI0303).

A shop may have ten units left and still need to order today. The decision
depends on how quickly the product sells, how long the supplier takes and
how much stock the shop wants to keep in reserve. CommerceIQ uses those
three inputs to calculate a reorder point for each product.

![Inventory dashboard showing 41 units in stock, 30 sold and two reorder alerts](docs/screenshots/dashboard.webp)

*The dashboard counts all active products. Sales cover the last seven days.*

## Two phases

**Phase 1** uses HTML, CSS and vanilla JavaScript. The browser saves products
and sales in LocalStorage. JavaScript updates the table and highlights products
that need reordering. [View the Phase 1 dashboard](docs/screenshots/phase-1.webp).

**Phase 2** uses React, Vite and Context for the interface. A Node.js and
Express API uses Mongoose to store products and sales in MongoDB. The two
phases share the [forecast calculation](phase-1/js/forecast.js). Their data
is separate.

A shopkeeper can sign in, add or edit products, receive stock, record sales and
archive discontinued items while keeping their sales history. The product
list supports search by name or SKU, filtering, sorting and pagination.
**Reset filters** clears the search and status, sorts by name A–Z and returns
to page one with 10 products per page.
Multer receives product images and Sharp validates and converts them to WebP.

## Shops and permissions

Choose **New shopkeeper? Sign up** and enter your name, shop, email and
password twice. Sign in to open an empty shop. Each account owns one shop.
Two shops can use the same SKU. Each sees its own photos, stock, sales,
forecasts and live updates.

The Super Admin keeps the **CommerceIQ Demo** inventory. **User Management**
shows shopkeeper accounts and totals, with search, pagination and status
controls. Disabling an account signs it out. Reactivation requires a new
login. The Super Admin cannot browse other shops' inventory.

## How the forecast works

The calculation includes today and the previous six calendar days. Days with
no sales count as zero. The [boundary test](tests/forecast.test.js) checks
that on January 3, December 28 counts and December 27 falls outside the window.

```text
Average daily demand = units sold in 7 days / 7
Reorder point = ceil(average daily demand × lead time in days + safety stock)
Reorder when stock ≤ reorder point
```

For example, a mouse sold 14 units in seven days. That averages 2 per day.
Delivery takes 4 days and the shop keeps 3 units in reserve. The reorder
point is **2 × 4 + 3 = 11 units**. At 10 units the shop should reorder.
The formula rounds fractional results up to the next whole unit.

![Forecast table with demand, stock, reorder points and recommendations](docs/screenshots/forecast.webp)

*The product list compares stock with safety stock. The forecast also accounts
for demand during delivery, so an item marked “In stock” can need reordering.*

## Architecture and data flow

```mermaid
flowchart LR
  UI[React frontend] -->|HTTP| API[Express REST API]
  API -->|Inventory requests| Auth[JWT middleware]
  Auth --> Routes[Product, sale and forecast routes]
  Routes --> Models[Mongoose]
  Models <--> DB[(MongoDB)]
  Routes --> Forecast[Seven-day forecast]
  Routes -->|After successful writes| Events[EventEmitter]
  Events --> Socket[Socket.IO]
  Socket -->|Notify this shop| UI
```

A sale checks available stock and deducts it in one database update. A MongoDB
transaction saves that change and the sale together. If either fails, both
are rolled back. After a successful commit, Socket.IO tells sessions in that shop
about the change. React reloads the latest data and shares alerts through Context.

See the [architecture notes](docs/architecture.md) and [API reference](docs/api.md)
for request formats, permissions and error responses. Both
`GET /api/inventory/forecast` and `GET /api/v1/inventory/forecast` use the same formula.

## Run Phase 1

From the repository root, run `npm run dev` and open <http://localhost:5500>.
Choose **Load sample data** to try the prototype. It needs only Node.js and
a browser.

## Run the React dashboard

**Upgrading from v1.3?** Back up the database and follow the
[migration guide](docs/deployment.md#upgrade-from-v13) before starting v1.4.
The linked live demo and deployment evidence are for v1.3.

Use Node.js 22.12 or a newer supported release, npm and a MongoDB replica set
or transaction-capable Atlas cluster. Use a development database for demos.

1. Run `npm ci --include=optional` in the project root. Sharp needs the native
   packages for your operating system and CPU.
2. Follow [database setup](docs/database-setup.md) and [admin setup](docs/auth-and-crud.md).
   Keep the MongoDB URI, signing key and admin credentials private. If you
   already migrated the Super Admin, skip account creation.
3. Optionally run `npm run db:seed` to add sample products and sales to the
   Super Admin’s development shop.
4. Run `npm run api:dev` in one terminal. Check <http://localhost:4000/api/v1/health>.
5. Run `npm run client:dev` in another terminal. Open the URL printed by Vite
   (usually <http://localhost:5173>) and sign in. If you change `API_PORT`,
   set it in the Vite terminal too.

### Try a sale

![Sales form for 12 mechanical keyboards with 25 in stock](docs/screenshots/record-sale.webp)

Enter a valid quantity to preview the remaining stock. The server checks stock
again when you submit the sale.

*In the sample inventory, selling 12 keyboards leaves 13. With 14 sold over
seven days, a five-day lead time and four safety units, the new reorder point
is 14. The keyboard now appears in the alerts.*

[Product management](docs/screenshots/products.webp) ·
[Image upload preview](docs/screenshots/image-upload.webp) ·
[Reorder alerts after the sale](docs/screenshots/reorder-alerts.webp) ·
[Mobile dashboard](docs/screenshots/mobile.webp)

These earlier screenshots use synthetic products and a test account.

## Tests and verification

| Command | Local v1.4 result |
| --- | --- |
| `npm test` | 57 backend and Phase 1 tests passed |
| `npm run test:client` | 10 client tests passed |
| `npm run test:mongo` | 15 integration tests passed on an isolated local replica set |
| `npm run build` | Production client built in `client/dist/` |

For an isolated HTTP demo, start the [local replica set](docs/database-setup.md#optional-local-replica-set)
and run `npm run postman:api`. Follow the [Postman Desktop instructions](docs/api.md#postman-demo)
to import the collection and temporary environment. This API uses port 4001
and its own database. Stop it with Ctrl+C while MongoDB is still running.

In an earlier release, the student confirmed **12 requests, 18/18 assertions passed and zero failures**
in Postman Desktop. This is a separate result from the automated tests.

## Render Free deployment

For v1.3, the student verified that CommerceIQ runs on Render and connects to MongoDB
Atlas. On the live site, the student confirmed mobile login, product image
loading, sales forecasts, reorder alerts and real-time stock updates across
sessions.

### Set up a separate demo

1. Create a separate Atlas Free demo cluster. Restrict the database user to
   `commerceiq_demo` and create the first app admin privately from your computer.
2. Use [render.yaml](render.yaml) to configure one Free Node 24 web service.
   Set the private demo `MONGODB_URI`. The Blueprint generates `JWT_SECRET`.
   Allow the service's outbound IP ranges in Atlas.
3. Build with `npm ci --include=dev --include=optional && npm run build`.
   Start with `npm run api:start`. Express serves React, the API and Socket.IO
   on Render's assigned `PORT`. Check `/api/v1/health` and sign in over HTTPS.

Follow the [deployment guide](docs/deployment.md) for the exact settings and
safe admin setup. The image persistence test after a server restart ran locally.

## Known limitations

- A seven-day average reacts to recent sales. It cannot predict seasonal
  changes or promotions in advance.
- Registration does not verify email ownership. Use synthetic data for demos.
- The JWT stays in React memory. Reloading the page requires another login.
- Live updates and login and registration limits apply to one API process. Reconnecting reloads
  current inventory. Use **Refresh inventory** after direct database changes.
- JPEG, PNG and WebP uploads are limited to 2 MB, 6,000 pixels per side and
  24 megapixels. Development stores WebP files in private `uploads/products/`.
  Production stores one WebP up to 256 KiB inside each product in MongoDB.
  Existing local files remain readable where present. There is no automatic migration.
- Atlas Free has about 0.5 GB for data and indexes. Render Free can sleep
  after 15 minutes of inactivity and take about a minute to start again.

The [university checklist](docs/university-compliance.md)
tracks project evidence and open faculty questions. The [learning log](docs/learning-log.md)
is for the student's own work and reasoning.
