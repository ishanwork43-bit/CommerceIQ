# Deployment preparation

No hosting service has been configured. For a free classroom demo, run the
app locally with the [local replica set](database-setup.md#optional-local-replica-set).
For a public demo, first check whether the university provides a server with
persistent disk space and HTTPS. Otherwise, compare the cost of one small
VM with a managed Node service plus a persistent volume. Check current storage,
sleep and network limits before choosing a free tier.

## Recommended layout

Use one public HTTPS address. A reverse proxy such as Caddy or Nginx serves
the static React files and forwards API and socket traffic to one Node process.
This matches the relative URLs the client uses in development.

| Blocker | Practical solution |
| --- | --- |
| Vite's development proxy is absent from the build | Serve `client/dist/` as the site root. Forward `/api/*` unchanged to Express. Keep the repository and uploads outside the public root. |
| Live updates need a continuous connection | Forward `/socket.io/*` to the same API, including HTTP polling and WebSocket upgrades. Allow long connections and use an idle timeout of at least 60 seconds. Sleeping hosts can interrupt updates. |
| A standalone MongoDB server cannot commit sales | Use a transaction-capable Atlas replica set. Check whether a free cluster meets the demo's limits. |
| Local files can disappear on redeploy | Mount a private persistent volume at the application's `uploads/products/` path. Give the API user write access. Back up that volume with MongoDB. If the host lacks durable storage, choose another host or adapt the image code for object storage before launch. |
| The login limiter uses the connection IP | Behind a proxy, users may share one limit. Before public use, configure Express to trust only the actual proxy hops and make the proxy replace untrusted forwarded headers. Verify limits from two clients. |

## Setup on the chosen host

1. Create a dedicated Atlas database user with read/write access only to the
   application database. Allow the API host's outbound IP in Atlas. Keep TLS
   enabled and avoid unrestricted network access.
2. Set these values through the host's private environment settings. Keep
   secrets out of React, build logs and Git.

   | Variable | Use |
   | --- | --- |
   | `MONGODB_URI` | Atlas connection string including the application database name |
   | `JWT_SECRET` | Stable random signing key generated from at least 32 random bytes |
   | `API_PORT` | Port the proxy targets, default 4000. Map the host's assigned port here if necessary. |
   | `NODE_ENV` | Set to `production` for the running API |
   | `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Temporary inputs for first admin creation only |

3. Install with `npm ci --include=dev --include=optional` on a supported Node
   platform. Vite needs development dependencies at build time. Sharp needs
   the platform-specific optional packages. Run `npm run build`.
4. If no admin exists, use `npm run admin:create` in a private one-time setup
   session before enabling production mode. The script refuses to run in
   production. Remove the temporary admin variables afterward. Keep the
   public API offline until setup is complete. Skip demo seeding.
5. Start the backend with `npm run api:start`. Restrict direct access to the
   Node port. Configure a valid TLS certificate and redirect HTTP to HTTPS.
   The browser will use secure WebSocket connections over the same origin.
   Keep one API process because alerts and login limits live in memory.

## Verify before sharing

Use a separate staging database and synthetic products. Check that
`/api/v1/health` returns 200 and a request to `/api/v1/products` without a
token returns 401. Sign in to two windows. Record a sale and confirm that
both dashboards update. Upload an image, restart the service and verify the
image still loads after login. Check that the file has no public static URL.
