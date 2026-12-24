# Render Free and Atlas Free setup

## Live deployment — v1.3

**Live URL** — <https://commerceiq-xhm9.onrender.com>

The student verified that the Render web service connected to MongoDB Atlas.
The student also signed in on a mobile device, retrieved product images,
checked sales forecasts and reorder alerts, and confirmed that stock changes
appeared in other sessions without a manual refresh.

The restart test for image persistence ran on a local database. The steps
below explain how to set up a separate demo and repeat the checks.

One Node process serves the built React app, Express routes and Socket.IO.
Use the same HTTPS URL for all three. There is no second frontend service,
public API key, persistent disk or background worker.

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

## 2. Create the first admin privately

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
credentials to Render, the React build, screenshots or Git. There is no public
registration route. Leave the demo empty until you sign in and add sample items.

## 3. Configure one Render web service

When ready to deploy, connect the repository using **New → Blueprint** and
review [render.yaml](../render.yaml), or use **New → Web Service** with the
same settings. Select the branch containing v1.3. Creating a service starts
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
  Only Render mode trusts one hop. Verify the five-attempt login limit from
  separate networks. No cross-origin API access is enabled. Socket clients
  still need an admin JWT even if their request omits the Origin header.

## Free-tier limits

- [Render Free](https://render.com/docs/free) can spin down after 15 minutes
  of inactivity. Allow about a minute for a cold start. Its filesystem is
  ephemeral. Login counters and open sockets reset on restart.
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
