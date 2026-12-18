# CommerceIQ v0.4 — Product CRUD and admin login

This milestone adds product create, read, update and delete APIs. Writes need
an admin JWT. Public reads still reveal inventory details, so don't deploy this
prototype with confidential store data. More security work is pending.

## First-time setup

1. Run `npm install` after applying the update.
2. Keep your existing **private** `.env` with `MONGODB_URI`.
3. Generate a random secret locally:
   `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`
4. Paste the generated string into `JWT_SECRET=` in `.env`.
5. Add `ADMIN_EMAIL=` and `ADMIN_PASSWORD=` to your **private** `.env`.
   Use an email you control and a unique password of at least 12 characters.
6. Run `npm run admin:create` once.
7. **Remove `ADMIN_PASSWORD` from `.env` immediately** after account creation.
8. Run `npm run api:dev`. Use Postman or curl to test the endpoints.

**Do not** paste the `.env`, JWT, Atlas password, or full connection URI into
chat, a screenshot or GitHub. `.gitignore` already excludes `.env`.

## Endpoints

| Method | Path | Authentication | Purpose |
| --- | --- | --- | --- |
| POST | `/api/v1/auth/login` | Email/password | Returns a 1-hour admin access token |
| GET | `/api/v1/products` | None | List products |
| GET | `/api/v1/products/:id` | None | Read a product |
| POST | `/api/v1/products` | Admin Bearer JWT | Add a product |
| PATCH | `/api/v1/products/:id` | Admin Bearer JWT | Update allowed fields |
| DELETE | `/api/v1/products/:id` | Admin Bearer JWT | Delete a product without sales |
| GET | `/api/inventory/forecast` | None | Existing reorder forecasting |

First, log in with POST `/api/v1/auth/login` and JSON body:

```json
{ "email": "your-admin-email@example.com", "password": "YOUR_PASSWORD" }
```

In Postman, set **Authorization → Bearer Token** on write requests.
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

Example PATCH JSON: `{ "stock": 12 }`. Product IDs are MongoDB IDs from
`GET /api/v1/products`. Updating stock is currently an admin adjustment,
not a complete audited stock movement flow.

Expected responses: create 201; read/update 200; delete 204; invalid
input 400; missing/expired token 401; forbidden 403; missing product 404;
duplicate SKU or sales-history delete 409.

**Deletion rule:** Products with sales history cannot be deleted. Use a
newly created test product with no sales to test deletion. Existing sample
products already have sale records.

## Tests and remaining work

`npm test` checks request validation, auth handling, duplicate SKUs,
create/update/delete behavior and existing forecasts using fake repositories.
These tests do **not** verify real MongoDB transactions or actual Atlas CRUD.
Check persistence by creating a test product, restarting the server and
reading it again.

Before public production use, implement login rate limiting, better
monitoring, audit logs for inventory edits, stock-safe sales writes,
role management, and read authorization as required. This prototype is
for local development and university evaluation, not real customer data.
