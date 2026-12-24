# CommerceIQ v1.4.1 architecture

The [overview diagram](../README.md#architecture) shows the inventory request
and notification paths. The two phases have separate data.

## Phase 1

Browser forms call `phase-1/js/app.js`. The app saves products and sales
through `storage.js` and updates the DOM. The forecast uses only the supplied
products, sales and dates, so Express can use the same calculation.
The local seed and Postman scripts reuse the synthetic sample data.

## Phase 2

During development, Vite proxies `/api` and `/socket.io` to Express.
In production, Express serves the React build and shares its HTTP server
with Socket.IO. MongoDB must connect before the server starts.

### Accounts and independent shops

Multi-tenancy means several shops share one application and database.
Each account owns one shop. Registration normalizes the email, hashes the
password with bcrypt and assigns the shopkeeper role. Login and signup
each allow five attempts per IP in a rolling 15-minute window.

React keeps the one-hour JWT in memory. Express verifies its signature,
issuer, audience and expiry, then checks the current account’s role, status
and token version. The verified account ID determines the shop. Every
inventory query uses it, including both writes in a sale. The unique
`(shopId, sku)` index lets different shops reuse the same SKU.

Only the Super Admin can list shopkeeper accounts and change their status.
Disabling an account increments its token version and disconnects its sockets.
Reactivation requires a fresh login. Account management gives no access to
another shop’s products or sales.

### From sale to reorder alert

1. `InventoryDialog.jsx` keeps the product, quantity and date in React state.
   It previews remaining stock. The server validates the sale again.
2. `inventoryRepository.js` deducts units only if enough stock remains.
   A MongoDB transaction commits the deduction and sale together or rolls
   both back. Restocks check the previous count to prevent stale edits.
   Archiving hides a product and preserves sale references.
3. The forecast uses [seven calendar days](../README.md#forecast-example).
   The server compares the reorder status before and after a change.
4. After a successful write, Node’s EventEmitter tells the socket listener.
   A threshold crossing also emits a local `reorder:changed` event. The client
   receives a single `inventory:updated` message with the change.
5. HTTP handles requests and responses. A WebSocket stays open for live
   updates. Socket.IO supports polling and reconnection. The server verifies
   the JWT at connection, selects the shop room and rechecks access before
   delivery. All writes go through HTTP.
6. React Context shares totals, alerts and connection status. The client
   remembers the last 100 event IDs and groups refreshes within 100 ms.
   Reconnection reloads current data. Filters affect the displayed page
   while dashboard totals use the full shop forecast.

Notifications and rate limits run in one process. Direct database edits and
the start of a new day do not emit events. Use **Refresh inventory** when needed.

### Images and browser storage

Multer buffers one authenticated upload. Sharp validates and re-encodes the
image. Production keeps one WebP of up to 256 KiB in the product. Normal
queries exclude the bytes. Development uses private local files with generated
names. See [image limits and cleanup](api.md#product-images).

React fetches photos with the JWT and releases temporary preview URLs after use.
The initial theme comes from the system unless a saved choice exists.
The theme button stores `commerceiq.theme` in LocalStorage. Reloading keeps
the theme and clears the in-memory session.
