# CommerceIQ v1.4.1 accounts and product examples

## First Super Admin

Use this one-time setup for an empty development database after
[configuring MongoDB and JWT](database-setup.md). For a separate Atlas demo,
use the [private setup instructions](deployment.md#2-create-the-first-super-admin-privately-on-a-new-database).

1. Before sharing the app, set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in your
   private local environment. Use a unique password of 12–72 UTF-8 bytes.
2. Run `npm run admin:create`. This creates the Super Admin and the
   **CommerceIQ Demo** shop. It refuses to replace an existing admin.
3. Remove both temporary settings. Keep the password private. Follow
   [Run locally](../README.md#run-locally) to start the API and React app.

## Shopkeeper signup and sign-in

Choose **Sign up**. Enter the owner name, shop name, email, password and
confirmation. Sign in to open an empty shop. Only the Super Admin sees
**User Management**. See the [account endpoints](api.md#registration-and-user-management)
for registration rules and account status changes.

For manual API calls, send JSON to `POST /api/v1/auth/login` using your
local test account.

```json
{ "email": "owner@example.test", "password": "<local test password>" }
```

Use the returned `accessToken` as the bearer token for inventory requests.
The [Postman collection](api.md#postman-demo) handles this automatically.

## Product examples

Send this JSON to `POST /api/v1/products` to create a product.

```json
{ "sku": "MOU-010", "name": "Office Mouse", "stock": 15, "leadTimeDays": 4, "safetyStock": 3 }
```

Use the returned product ID for the following requests.

| Request | Example | Result |
| --- | --- | --- |
| `GET /api/v1/products/:id` | Read before editing | 200 with current values |
| `PATCH /api/v1/products/:id` | `{"name":"Desk Mouse"}` | 200 with new name |
| `PATCH /api/v1/products/:id` | `{"expectedStock":15,"stock":20}` | 200 if stock is still 15, otherwise 409 |
| `DELETE /api/v1/products/:id` | Archive the item | 204, SKU reserved and sales retained |

Use the [sales endpoint](api.md#post-apiv1sales) when a customer buys an item.
Changing the stock count alone does not record demand.
