# Architecture and design

## Phase 1 — Vanilla JavaScript

Browser forms -> app.js -> forecast.js -> DOM reorder alerts
                  |
                  +-> storage.js -> LocalStorage

This is a browser prototype. It never connects to MongoDB.

## Phase 2 — inventory API

Browser/API client -> Express routes -> inventoryRepository -> Mongoose -> MongoDB
                             |
                             +-> forecast.js (same 7-day calculation)

Product fields include SKU, name, stock, leadTimeDays, safetyStock, archivedAt and imageName.
SaleRecord model: product reference, quantity, date.

The forecast reads active products and their recent sales. JWT middleware
checks the token and looks up the account on every inventory request. Product
and sale writes also require admin privileges. Login uses a bounded in-memory
limit of five attempts per IP per rolling 15 minutes. A sale uses one MongoDB session for the
conditional stock decrement and sale insert. Manual adjustments match the
last known stock count. Archival timestamps the product and keeps sale references
intact. A null archive filter also matches products created before v0.5.
A seed script adds synthetic example data without overwriting stock.
Database connection must succeed before the HTTP server starts.

Important: API unit tests inject fake data functions to avoid requiring a
database. Run `npm run test:mongo` for live checks on a local replica set.

## Phase 2 — React dashboard

In production Express serves `client/dist/` on the same HTTP server as
Socket.IO and the REST routes. In development Vite serves `client/` and
proxies `/api` and `/socket.io` to that server. In
`client/src/main.jsx`, React holds the admin session in memory. The request
helper attaches the JWT on protected requests. A 401 or 403 ends the session.

- `Products.jsx` requests one page at a time. Changing a search or filter
  resets the page and cancels outdated requests.
- `InventoryContext.jsx` shares the full forecast, totals and alerts with the
  dashboard, sidebar and forecast views. The server calculates reorder points.
- `InventoryDialog.jsx` keeps product ID, quantity and date in React state
  for controlled sales entry. Restocks send the expected and new stock counts.
  Successful changes reload product and forecast data.
- The client imports the existing pure date and stock helpers. Phase 1 still
  uses its own LocalStorage and needs no API session.

## Product image storage

Admin middleware runs before Multer buffers a single file. Sharp validates and
converts the image. Production stores a WebP of up to 256 KiB in the product
document. Mongoose excludes `imageData` from normal queries. The listing
and forecast use the `imageStored` flag or legacy filename to report `hasImage`.
Replacing or clearing the embedded photo uses one atomic product update.

In development Express writes the WebP to a private uploads directory with a
product ID and random UUID in its filename. MongoDB atomically swaps the image
reference and returns the previous document, so each upload can clean up the
file it replaced. The filesystem and MongoDB have separate failure modes.
See [image API](api.md#product-images) for recovery details.

React fetches each image with the session JWT. It creates a temporary browser
URL for the picture and revokes it when the picture changes or leaves the page.
The uploads directory is outside the Vite file allowlist.

## Next development milestones

- Owner/staff permissions.
- Optional analytics and recommendations after the official core.

Keep database credentials and signing secrets out of the client and Git.

## Forecast calculation

Daily demand = units sold in the last 7 calendar days / 7.
Reorder point = ceil(daily demand * supplier lead time + safety stock).
A reorder alert appears when current stock <= reorder point.
This moving average is not a trained machine learning model.

## Real-time flow and viva notes

1. **EventEmitter** is Node's in-process dispatcher. Each Express app has one.
   Routes publish a named change after the write succeeds. A sale waits for
   the entire transaction to commit so retries cannot send extra alerts.
2. **Event-driven design** separates writes from delivery. The shared forecast
   compares stock and demand before and after a change. A threshold crossing
   also emits local `reorder:changed`. The socket listener forwards only the
   original change with the transition included. Listener errors cannot undo a sale.
3. **HTTP and WebSocket** share the Node HTTP server. HTTP handles individual
   requests and responses. WebSocket keeps a two-way connection open so the
   server can push updates. Socket.IO adds events, polling fallback and retries.
4. **Socket authentication** checks the same signed JWT as Express, then verifies
   the current admin account. The server checks access before delivery and
   disconnects expired sessions. The client cannot submit writes over the socket.
5. **React Context** shares connection status and refreshed inventory across
   views. One subscription per signed-in workspace remembers the last 100
   event IDs, groups refreshes within 100 ms and disconnects on logout.

Events are best effort within one process. A reconnect fetches current data.
Direct database edits and calendar changes alone do not emit events. Use
Refresh inventory for those cases. The HTTP forecast remains authoritative.
