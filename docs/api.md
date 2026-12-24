# CommerceIQ v1.4.1 API

[Run locally](../README.md#run-locally) with a MongoDB replica set. The default
API address is `http://localhost:4000`. For the live site, use
<https://commerceiq-xhm9.onrender.com>. Use the [isolated demo](#postman-demo)
for collection runs.

## Access and login limits

Public routes are `GET /api/v1/health`, `POST /api/v1/auth/login` and
`POST /api/v1/auth/register`. Send [login JSON](auth-and-crud.md#shopkeeper-signup-and-sign-in) with email and
password. A successful login returns `accessToken`, `tokenType` (Bearer),
`expiresIn` (3600 seconds), `role` and `shopName`.

Use `Authorization: Bearer <accessToken>` for all other API routes. Both
`shopkeeper` and `superadmin` can read and change their own inventory.
The server gets the shop from the verified account. Do not send a shop ID.
Another shop's product ID returns 404, including for images and sales.
SKU uniqueness and list totals apply within one shop.

Login accepts up to **five attempts per IP in any rolling 15 minutes**.
Successful, failed and malformed requests all count. Further attempts return
429 with `Retry-After` in seconds until the oldest attempt expires. Blocked
requests do not extend the wait. Registration has a separate limit with the same rules.

The in-memory limiter keeps up to 10,000 IP addresses and five timestamps per
address. At capacity, new IPs receive 429 until an entry expires. This limit
resets on restart and each server process keeps separate counts. Express uses
the direct connection IP by default. Render mode trusts one proxy hop. Users
behind a shared network or reverse proxy can share a limit.

| HTTP | Meaning |
| --- | --- |
| 400 / 413 | Malformed JSON or invalid input / JSON body exceeds 20 KB |
| 401 | Incorrect credentials or a missing, invalid or expired token |
| 403 | Account no longer exists or lacks the required permission |
| 429 | Login or registration limit reached or limiter at capacity |
| 500 | Unexpected server error. Responses omit internal details. |
| 503 | Authentication is not configured |

## Registration and user management

The React signup form creates a shopkeeper. The Super Admin’s **User Management** tab uses the two users routes below.

- `POST /api/v1/auth/register` accepts exactly five JSON strings. Send
  `ownerName` (1–80 characters), `shopName` (1–100), `email` (up to 254),
  `password` (at least 12 characters after trimming, up to 72 UTF-8 bytes)
  and matching `confirmPassword`. Names are trimmed. Email is trimmed and
  lowercased. Returns 201 with a message, 409 for an existing email or
  400 for invalid fields, including any supplied role. Sign in separately.
- `GET /api/v1/users?search=paper&page=1&limit=10` requires Super Admin.
  Search matches part of an owner name, shop name or email, ignoring case
  (up to 100 characters). Page starts at 1. Limit defaults to 10 and goes
  up to 100. Invalid parameters return 400. A 200 response contains
  `items` with `_id`, `ownerName`, `shopName`, `email`, `createdAt`, `active`,
  filtered `pagination` with `currentPage`, `totalRecords`, `totalPages` and
  overall shopkeeper `counts` with `total`, `active`, `disabled`.
- `PATCH /api/v1/users/:id` requires Super Admin. Send only
  `{"active":false}` to disable or `{"active":true}` to reactivate.
  Success returns 204. Invalid input returns 400, self-changes and
  shopkeeper requests return 403, and missing shopkeepers return 404.
  Disabling disconnects live sessions and revokes earlier tokens even
  after reactivation. Disabled logins return 401.

## GET /api/v1/products

Send a bearer token. The listing returns active products only. All query
parameters are optional and can be combined.

| Parameter | Default | Accepted values |
| --- | --- | --- |
| `page` | `1` | Positive whole number, starting at 1 |
| `limit` | `10` | Whole number from 1 to 100 |
| `search` | No search | 1–60 characters. Matches part of the name or SKU, ignoring case. |
| `status` | All active products | `out-of-stock`, `low-stock` or `in-stock` |
| `sort` | `name` | `name` or `stock` |
| `order` | `asc` | `asc` or `desc` |

Out of stock means zero units. Low stock means a positive count at or below
that product's safety stock. In stock means above safety stock. These filters
use current counts. The forecast separately considers demand and lead time.

For example, this request finds low-stock products with “usb” in the name or
SKU and returns the second page, highest stock first.

```http
GET /api/v1/products?search=usb&status=low-stock&sort=stock&order=desc&page=2&limit=2
Authorization: Bearer <accessToken>
```

Example response with three matching products

```json
{
  "items": [
    {
      "id": "507f191e810c19729de86001",
      "sku": "CB-03",
      "name": "USB Hub",
      "stock": 2,
      "leadTimeDays": 1,
      "safetyStock": 3,
      "hasImage": false
    }
  ],
  "pagination": { "currentPage": 2, "limit": 2, "totalRecords": 3, "totalPages": 2 }
}
```

MongoDB filters and sorts before selecting the page. Equal values use ascending
product ID as a tie-breaker. Totals count all active matches across pages.
A page past the last returns HTTP 200 with an empty `items` array. No matches
means zero pages. Forecasts still use every active product unless a product ID is supplied.

Use decimal integers without signs or leading zeros. The product of `page` and
`limit` must be a safe integer. Unknown, repeated or invalid parameters return
400. Search ignores surrounding spaces and treats punctuation literally.
URL-encode special characters such as `+` (`%2B`).

## Product images

Use the active product ID from the product listing. Product details, list items
and forecast rows include `hasImage`. The image filename stays private.

| Route | Access | Success |
| --- | --- | --- |
| `PUT /api/v1/products/:id/image` | Bearer JWT | 204, upload or replace |
| `GET /api/v1/products/:id/image` | Bearer JWT | 200, WebP bytes with private, no-store caching |
| `DELETE /api/v1/products/:id/image` | Bearer JWT | 204, clear the reference and remove the photo |

In Postman, set **Authorization → Bearer Token**. For PUT choose **Body →
form-data**, add a single field named `image` of type **File**, then choose
a file. Let Postman or the browser set the multipart boundary. Example using
local shell variables for the product ID and access token

```sh
curl -X PUT "http://localhost:4000/api/v1/products/$PRODUCT_ID/image" \
  -H "Authorization: Bearer $ACCESS_TOKEN" -F "image=@product.jpg"
```

Multer accepts one file up to 2,097,152 bytes. Sharp checks the format, dimensions
and decoded pixels. The MIME type must match the JPEG, PNG or WebP content.
Use a single still image up to 6,000 pixels per side and 24 million pixels total.
The server applies orientation, strips metadata and saves a WebP up to 1,200 pixels
per side. The filename supplied by the client is ignored.

| HTTP | Reason |
| --- | --- |
| 400 | Invalid product ID, missing file, wrong field, extra parts or malformed multipart body |
| 401 / 403 | Missing or invalid token / insufficient access |
| 404 | Missing or archived product, or no image on a GET |
| 413 | Upload exceeds 2 MiB or the production WebP exceeds 256 KiB |
| 415 | Unsupported, mismatched, corrupt or over-dimensioned image |
| 500 | Storage or database failure |

React saves product details and the image in separate requests. If the first
succeeds and the photo fails, reopen Edit to retry the photo without creating
a duplicate product. Rejected files leave the current image unchanged.

In production, each product holds one compressed WebP. The protected image
route explicitly selects the bytes. Product details, listings and forecasts
only expose `hasImage`. Replacement, removal and archival update the image
and its flag together. Both storage modes can read older local photos when
the files exist. No automatic migration runs.

In development the API writes a new file before switching the MongoDB reference. Replacement,
removal and archival clean up the previous file. Failed database writes trigger
a reference check before cleanup. An interrupted process, unreachable database
or failed filesystem cleanup can leave an unused file. With writes stopped,
compare files with MongoDB references before removing any confirmed orphans.

## POST /api/v1/sales

Use a bearer token and `Content-Type: application/json`.
Get an active product ID from `GET /api/v1/products`.

```json
{
  "productId": "507f191e810c19729de86001",
  "quantity": 3,
  "date": "2025-03-14"
}
```

All three fields are required. Extra fields are rejected.

- `productId` must be a 24-character hexadecimal MongoDB ID.
- `quantity` must be a positive safe integer, at most the available stock.
- `date` must be a real calendar date in `YYYY-MM-DD` format, today or earlier
  by the server's calendar. The API stores the date at UTC midnight.

Example response with HTTP 201 for a product that had 10 units in stock

```json
{
  "sale": {
    "id": "507f191e810c19729de86002",
    "productId": "507f191e810c19729de86001",
    "quantity": 3,
    "date": "2025-03-14"
  },
  "remainingStock": 7
}
```

MongoDB checks available stock and subtracts the quantity in one update.
A transaction commits that update and the sale together. If the insert fails,
the stock change rolls back. Each successful POST records a separate sale.

| HTTP | Meaning |
| --- | --- |
| 400 | Invalid JSON or sale fields |
| 404 | Product missing or archived |
| 409 | Insufficient stock |
| 500 | Database or transaction failure, including standalone MongoDB |

## Products and inventory

See the [product examples](auth-and-crud.md#product-examples).
`POST /api/v1/products` requires all five fields and returns 201. Use a name
of 1–60 characters, a SKU of 2–24 letters, digits or hyphens, non-negative
whole numbers for stock and safety stock, and 1–365 days for lead time.
SKU matching ignores case. A duplicate in the same shop returns 409.
Product creation accepts initial stock. To adjust stock with `PATCH /api/v1/products/:id`,
send both the count just read and the desired count, e.g. `{"expectedStock":7,"stock":12}`.
If the count has changed, the entire edit fails with 409. Read the product again
and review the adjustment. Other edits, such as a name change, need neither field.

`DELETE /api/v1/products/:id` returns 204 and archives the product. Its SKU stays
reserved and its sales keep their product reference. Lists and forecasts omit
archived products. Direct reads, edits, repeat deletes and new sales return 404.

## GET /api/inventory/forecast

Also available at `GET /api/v1/inventory/forecast`. An optional
`?productId=<id>` selects one product. An empty ID returns 400 and an
unknown or archived ID returns 404.

The response includes `source`, `forecastDays` and `items`. Each item includes
`productId`, `name`, `stock`, `hasImage`, `unitsSold`, `averageDailyDemand`,
`reorderPoint` and `needsReorder`.
The calculation counts today and the six preceding calendar days. Older sales
still reduce stock. To see the forecast change, use today's date in the POST
example and request the forecast again.

## Health and tests

`GET /api/v1/health` returns `{"status":"ok","service":"commerceiq-api"}` after startup.

- `npm test` runs offline tests with injected data and Mongoose validation.
- `npm run test:mongo` uses a running local replica set on `127.0.0.1:27017`.
  It uses temporary databases and ignores `.env`.
  It checks login, account removal, product queries and pagination, concurrent
  purchases, stale edits, forecasts, archival, rollback, shop isolation,
  image persistence, status changes, socket delivery and migration. The rollback test deliberately triggers a database failure and logs a generic error.

## Live inventory updates

Use Socket.IO 4 on the API origin, default path `/socket.io`. Pass the login
JWT in the handshake, never in the URL. The Vite proxy supports both polling
and WebSocket upgrades.

```js
import { io } from 'socket.io-client';

const socket = io({ auth: { token: accessToken } });
socket.on('inventory:updated', change => console.log(change));
```

The server checks the current role, active status and token version.
It joins the socket to the account's shop room. Only sessions in that
room receive its inventory changes. Handshake errors use
`connect_error` with `Access denied.` or `Authentication unavailable.`.
Expired sessions disconnect. Removed accounts lose access before the next
delivery. Sign in again after access ends. Retry temporary network failures
and reload the forecast and current product page on reconnect.

One server message represents each successful change. Example sale at threshold

```json
{
  "eventId": "1d2e731b-c44b-42a4-8881-e09ffa621c7d",
  "type": "sale:recorded",
  "productId": "507f191e810c19729de86001",
  "reorder": { "name": "Mouse", "stock": 3, "reorderPoint": 3, "needsReorder": true }
}
```

Types are `sale:recorded`, `stock:updated`, `product:created`, `product:updated`
(including images) and `product:archived`. A newly low product triggers an alert.
A transition above the point sends `needsReorder: false`. Otherwise `reorder`
is null. Archiving removes the item on reload. All writes still use HTTP.

## Postman demo

### Start the isolated HTTP API

1. Run `npm ci` from the project root if dependencies are missing.
2. Reuse the local MongoDB replica-set primary on `127.0.0.1:27017`. If
   you need a new one, follow only [Optional local replica set](database-setup.md#optional-local-replica-set).
   Use a free port 27017 with a local mongod. Do not use a tunnel or initialize
   an existing database. A standalone server cannot run the sale transaction.
3. Run `npm run postman:api` on the computer running Postman. Wait for
   `Postman API ready` and keep the terminal open. If port 4001 is busy,
   resolve the conflict before sending requests.

The script connects directly to loopback with no replica discovery or Atlas
fallback. It skips dotenv and the normal server, seed and admin commands.
Each run gets a random database, signing key and temporary admin password,
three products, six sales and a temporary uploads directory. The collection
creates its own Demo Mouse. The regular dashboard on port 4000 uses separate data.

### Run in Postman Desktop

1. Use a current Desktop version in a private local workspace. Click **Import**
   and select [CommerceIQ.postman_collection.json](CommerceIQ.postman_collection.json)
   from `docs/`. Use this version if an older copy is installed.
2. Click **Import** again. Paste the full path printed after **Import environment**
   into the file chooser (macOS **Cmd+Shift+G**, Linux **Ctrl+L**).
   Select the newly imported **CommerceIQ local …** environment.
   It supplies `baseUrl`, `email` and `password`. Keep the file private.
   Do not share, sync or export the values or save response examples.
3. Open **Collections → CommerceIQ v1.4.1 inventory demo → … → Run collection**.
   Select **Run manually**, confirm the matching environment and
   `http://127.0.0.1:4001`, select all 12 in their original order, set
   **Iterations** to **1** and leave the data file empty. Leave **Keep variable
   values** and **Persist responses** off where available. Click **Run CommerceIQ
   v1.4.1 inventory demo**.
4. Check for **12 requests, 18 passed assertions, zero failures or skips**.
   Skips indicate a missing environment or unsafe URL. A new API session needs
   its newly generated environment. Login is limited to five attempts in 15 minutes.

The first three requests bypass bearer auth. Login stores the JWT in the
run-local `token` variable. The remaining nine inherit `Bearer {{token}}`.
Creation stores `productId` and sale entry sets `today`. Run the whole sequence
together using the same local date on the API and client.

| # | Request | Expected HTTP and checks |
|---|---|---|
| 1 | Health | 200 |
| 2 | Reject missing JWT | 401 |
| 3 | Admin login | 200, JWT returned |
| 4 | Create demo product | 201 |
| 5 | List products | 200 |
| 6 | Sell to reorder point | 201, 3 remaining |
| 7 | Check alert true | 200, point 3, alert true |
| 8 | Reject oversell | 409 |
| 9 | Restock | 200 |
| 10 | Check alert false | 200, point 3, alert false |
| 11 | Archive demo product | 204 |
| 12 | Confirm archived | 404 |

### Clean up

Press **Ctrl+C once** in the API terminal with MongoDB still running. Wait for
`Removed commerceiq_postman_…` and the shell prompt. Delete the matching imported
environment from **Environments** in Postman. The collection can stay. Stop
mongod only if you started a dedicated instance for this demo.

A forced kill or database outage can interrupt cleanup. In that case, confirm
the API has stopped. Connect Compass directly to
`mongodb://127.0.0.1:27017/?directConnection=true`. Match the **entire**
`commerceiq_postman_<UUID>` name against the startup message before dropping
only that database. Remove only the exact temporary directory printed for
that run. If unsure of either name, leave it alone. Never delete the replica
set data directory.
