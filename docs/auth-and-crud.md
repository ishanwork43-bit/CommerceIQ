# Product management and sign-in

Both roles manage their own shop with a bearer token. See the [API reference](api.md)
for registration, rate limits and Super Admin account controls.

## First-time setup for a new database

For existing v1.3 data, [migrate the account](deployment.md#upgrade-from-v13)
before starting the app. On an empty database, create the Super Admin privately
before opening public registration.

1. Run `npm ci` to install the locked dependencies.
2. Keep your existing **private** `.env` with `MONGODB_URI`.
3. If you already have a JWT secret, keep it and skip to step 5. Otherwise generate one locally.
   `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`
4. Paste the generated string into `JWT_SECRET=` in `.env`.
5. Add `ADMIN_EMAIL=` and `ADMIN_PASSWORD=` to your **private** `.env`.
   Use an email you control and a unique password of at least 12 characters.
6. Run `npm run admin:create` once.
7. **Remove `ADMIN_PASSWORD` from `.env` immediately** after account creation.
8. Run `npm run api:dev`. Start the [React client](../README.md#run-the-react-dashboard) or test with Postman.

**Do not** paste the `.env`, JWT, Atlas password, or full connection URI into
chat, a screenshot or GitHub. `.gitignore` already excludes `.env`.

## Endpoints

| Method | Path | Authentication | Purpose |
| --- | --- | --- | --- |
| GET | `/api/v1/health` | None | Check API availability |
| POST | `/api/v1/auth/login` | Email/password | Returns a 1-hour access token |
| GET | `/api/v1/products` | Bearer JWT | [Search, filter and page through products](api.md#get-apiv1products) |
| GET | `/api/v1/products/:id` | Bearer JWT | Read a product |
| POST | `/api/v1/products` | Bearer JWT | Add a product |
| PATCH | `/api/v1/products/:id` | Bearer JWT | Edit details or adjust stock with expectedStock |
| DELETE | `/api/v1/products/:id` | Bearer JWT | Archive a product |
| GET | `/api/v1/products/:id/image` | Bearer JWT | Read a product photo |
| PUT / DELETE | `/api/v1/products/:id/image` | Bearer JWT | [Set or remove a photo](api.md#product-images) |
| POST | `/api/v1/sales` | Bearer JWT | [Record a sale](api.md) |
| GET | `/api/inventory/forecast` or `/api/v1/inventory/forecast` | Bearer JWT | Reorder forecast |

First, log in with POST `/api/v1/auth/login` and JSON body:

```json
{ "email": "your-admin-email@example.com", "password": "YOUR_PASSWORD" }
```

In Postman, set **Authorization → Bearer Token** on all inventory requests.
Paste `accessToken` from the login response into Postman's token field.
Do not include the literal word `Bearer` twice.

Example product POST JSON:

```json
{
  "sku": "MOU-010",
  "name": "Office Mouse",
  "stock": 15,
  "leadTimeDays": 4,
  "safetyStock": 3
}
```

For a name change, PATCH `{ "name": "Desk Mouse" }`. For an inventory adjustment
from 15 to 20, PATCH `{ "expectedStock": 15, "stock": 20 }`. Read the current count
from `GET /api/v1/products/:id` first. Use the [sales route](api.md) for purchases
so the forecast includes the units sold.

Creation returns 201, reads and edits return 200, and archival returns 204.
Invalid input returns 400, authentication failures return 401 or 403, and
missing or archived products return 404. Duplicate SKUs within a shop and stale stock edits
return 409. Archival preserves sales history and keeps the SKU reserved.

See [API tests](api.md#health-and-tests) for offline and local MongoDB checks.
