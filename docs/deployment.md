# CommerceIQ v1.4.1 deployment

The student confirms that [CommerceIQ v1.4.1 is live on Render](https://commerceiq-xhm9.onrender.com).
The student previously verified Atlas connectivity, mobile login, product
photos, sales forecasts, reorder alerts and live stock updates. See the
[verification record](university-compliance.md#verification) for local checks.

One Express service serves React, the API and Socket.IO over the same HTTPS
origin. The steps below are for a **separate demo**. Leave the live service
and its credentials unchanged. See [legacy upgrades](#upgrade-from-v13)
only for a database that predates independent shops.

## 1. Prepare a separate Atlas demo

1. Choose **Free (M0)** in a dedicated Atlas project, preferably near the
   Render region. Use only synthetic products. Do not reuse a personal or
   production cluster URI. Stop if either provider requires a paid plan.
2. Under **Database Access**, create a dedicated database user with
   `readWrite` on **commerceiq_demo** only. This is a database login, separate
   from the admin who signs in to the app.
3. In **Network Access**, temporarily allow your computer's public IP for
   the admin setup below. After creating the Render service, open its
   **Connect → Outbound** details and allow the listed outbound IP ranges
   for that region in Atlas. Remove the temporary computer entry afterward.
   Recheck the ranges after a region change. Avoid `0.0.0.0/0`.
4. Copy the Atlas Node driver connection string privately. Include the database
   name before the query string. URL-encode special characters in credentials.
   Keep SRV and TLS enabled. This example contains placeholders only.

   ```text
   mongodb+srv://<database-user>:<encoded-password>@<cluster-host>/commerceiq_demo?retryWrites=true&w=majority
   ```

Render sets `RENDER=true`. In this mode the server selects `commerceiq_demo`
explicitly. The URI still chooses the cluster, so check both the hostname and
the database name before using it.

## 2. Create the first Super Admin privately on a new database

Use a clean local checkout with no private `.env` file. Install dependencies
with `npm ci --include=optional`. Verify you are using the demo cluster, then
run the following in a **Bash** terminal. The subshell discards the variables
on exit. The hidden prompts keep secrets out of shell history.

```bash
(
  unset RENDER
  export NODE_ENV=development
  read -rs -p 'Atlas demo URI: ' MONGODB_URI
  echo
  read -r -p 'Demo admin email: ' ADMIN_EMAIL
  read -rs -p 'Unique admin password (12–72 bytes): ' ADMIN_PASSWORD
  echo
  export MONGODB_URI ADMIN_EMAIL ADMIN_PASSWORD
  npm run admin:create
)
```

Run this once. Keep the admin password in a password manager. The script
hashes it with bcrypt and refuses to run in production. Never add admin
credentials to Render, the React build, screenshots or Git. Public registration creates shopkeepers only.
Create the Super Admin before sharing the URL.

## 3. Configure one Render web service

When ready to deploy, connect the repository using **New → Blueprint** and
review [render.yaml](../render.yaml), or use **New → Web Service** with the
same settings. Select the branch containing v1.4.1. Creating a service starts
its first deployment. If Atlas blocks the initial connection, finish the
outbound IP allowlist step and retry a manual deploy.

| Setting | Value |
| --- | --- |
| Runtime and plan | Node, Free, one instance |
| Root directory | Repository root (leave blank) |
| Build command | `npm ci --include=dev --include=optional && npm run build` |
| Start command | `npm run api:start` |
| Health check | `/api/v1/health` |
| Auto-deploy | Off |
| `NODE_VERSION` | `>=24.0.0 <25.0.0` (Node 24 LTS) |
| `NODE_ENV` | `production` |
| `MONGODB_URI` | Private Atlas demo connection string |
| `JWT_SECRET` | Blueprint-generated secret. For manual setup use a private random value of at least 32 random bytes. Keep it stable across restarts. |

Render supplies `PORT`, `RENDER` and `RENDER_EXTERNAL_URL`. Leave `API_PORT`
unset. Express binds to `0.0.0.0` on the assigned port. The build includes
Vite and Sharp's platform-specific packages. Only `client/dist/` is served
as public files. A missing build or unsafe JWT secret prevents startup.

## 4. Checks to repeat after deployment

- Open the generated HTTPS address. Render terminates TLS. Check that the
  React page and its assets load. Never send credentials over plain HTTP.
- Confirm `/api/v1/health` returns 200 and `/api/v1/products` without a JWT
  returns 401. The health route checks HTTP availability only.
- Sign in privately in two tabs. Check **Live** and the secure WebSocket
  upgrade on `/socket.io/`. Record a sale and check both dashboards. Keep
  the generated origin. A custom domain requires an origin review.
- Upload a synthetic photo. Restart the service, sign in again and confirm
  the photo still loads. Test replacement and removal. An unauthenticated
  image request must return 401.
- Confirm the proxy appends the real client IP as the last forwarded address.
  Only Render mode trusts one hop. Verify login and signup limits from
  separate networks. No cross-origin API access is enabled. Socket clients
  still need a valid account JWT even if their request omits the Origin header.

- With test accounts, register a second shop and check that it starts empty.
  Confirm only the Super Admin sees **User Management**. Test disabling
  and reactivating a shopkeeper. Check light and dark modes after reload.

## Free-tier limits

- [Render Free](https://render.com/docs/free) can spin down after 15 minutes
  of inactivity. Allow about a minute for a cold start. Its filesystem is
  ephemeral. Login and signup counters and open sockets reset on restart.
- [Atlas Free](https://www.mongodb.com/docs/atlas/reference/free-shared-limitations/)
  has about 0.5 GB of storage shared by data and indexes. Check current plan
  limits and monitor usage. Product count and sales history also consume space.
- Production stores one WebP per product, capped at 256 KiB after processing.
  A large photo may still need resizing even if the original fits the 2 MiB
  input limit. Replacement overwrites the bytes. Removal and archival clear
  them. Local files stay on the computer where they were uploaded. Use the
  protected form to upload demo photos to the new database.
- Keep the demo small. Check free usage limits before sharing the link.
  If required network access or capacity is unavailable, use the local demo
  instead of opening Atlas to all IPs or purchasing upgrades.

## Upgrade from v1.3

This section is only for an old single-shop database. Skip it for a new
database or one already using independent shops. The script has been
tested on isolated local data.

1. Run `npm ci --include=dev --include=optional`. Use a transaction-capable
   replica set. Rehearse the upgrade on a private restored copy first.
   Keep the old app offline during the real upgrade, including workers,
   seed commands and automatic deploys. v1.3 has no shop filters.
2. With writes stopped, take a database snapshot or use MongoDB Database
   Tools. For example, run `mongodump --config=/private/dump.yml --archive=/private/before.gz --gzip`
   with a protected config outside Git containing the source URI and database.
   Save any local `uploads/products/` separately. Verify the backup by
   restoring into an empty, isolated cluster with
   `mongorestore --config=/private/restore.yml --archive=/private/before.gz --gzip`.
   Use a separate destination config. Check counts, indexes and a sample image.
3. In a private Bash session, enter the **copy's** connection string, exact
   database name and existing admin email. Include the database in the URI
   path. Render uses `commerceiq_demo`. Check the host as well as the name.
   This command ignores the application's .env file.

   ```bash
   read -rs -p 'Migration URI: ' MIGRATION_URI
   echo
   read -r -p 'Database name: ' MIGRATION_DB
   read -r -p 'Existing admin email: ' MIGRATION_ADMIN_EMAIL
   export MIGRATION_URI MIGRATION_DB MIGRATION_ADMIN_EMAIL
   npm run db:migrate -- --dry-run
   ```

4. Compare product and sale counts with the backup. Stop on any unexpected
   data or missing product links. Only the selected admin becomes Super Admin.
   If extra legacy admins exist, review them first. Apply refuses them unless
   you explicitly append `--disable-others`. That option keeps their logins
   disabled as separate shopkeepers with placeholder names and no inventory.
5. After review, run `npm run db:migrate -- --apply` on the copy. The script
   creates a shop/SKU index, then assigns every legacy product (including
   archived items) and sale to **CommerceIQ Demo** in a transaction.
   It checks counts, sale links, email and password hash before dropping
   the old global SKU index. Stock, images and sale details stay in place.
   Repeat the dry run and check that both unassigned counts are zero.
   Run `unset MIGRATION_URI MIGRATION_DB MIGRATION_ADMIN_EMAIL`.
6. Verify the old login, stock, photos, forecasts and sales against the copy.
   Register two test shops and check that they start empty and can reuse a
   SKU. Disable one and check that only its sessions end. Repeat the backup
   and migration on the intended database **only with explicit approval**.
   Never run demo seeds against live data. Start v1.4.1 using the settings
   above and check the original account before reopening traffic.

**Recovery.** Keep writes stopped if a step fails. The same owner can rerun
the script after a dry run to finish an interrupted index change. Index
changes occur outside the transaction. For unexpected data, restore the
verified backup and matching files to a clean environment and run v1.3
against that restored database only. If v1.4.1 has accepted new writes,
preserve them separately and reconcile them before switching databases.
Never point v1.3 at a multi-shop database.
