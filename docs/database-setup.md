# CommerceIQ v1.4.1 local database

Use a development database. Sales need a replica set because stock and
sales history are saved in one transaction. Phase 1 only needs a browser
and the local static server.

1. Start the [local replica set](#optional-local-replica-set) or use a separate
   Atlas test cluster with access restricted to your development IP.
2. Install dependencies with `npm ci --include=optional`. If no private
   configuration exists, copy `.env.example` to `.env` at the repository root.
3. Check `MONGODB_URI`. The example uses `commerceiq` on the local `rs0` replica set.
   Keep an existing private signing key. For a fresh setup, generate a random
   value for `JWT_SECRET` with `openssl rand -hex 32` in a private terminal.
   Never share the URI, signing key or passwords.
4. On an empty database, [create the Super Admin](auth-and-crud.md).
   Only legacy single-shop databases need the [upgrade guide](deployment.md#upgrade-from-v13).
5. Optionally run `npm run db:seed` once for demo products and sales. Running
   it again preserves existing stock and skips existing sample sales. Their
   original dates eventually fall outside the forecast window.
6. [Start the app](../README.md#run-locally) and check
   <http://localhost:4000/api/v1/health>. If you change `API_PORT`, also
   export it in the terminal running Vite.

## Optional local replica set

For a fresh, local development database with MongoDB Community and `mongosh`
installed, use a free port 27017. Run the following in a terminal outside the
repository and keep it running.

```sh
mkdir -p commerceiq-data
mongod --dbpath commerceiq-data --replSet rs0 --bind_ip 127.0.0.1
```

In a second terminal, initialize this new replica set once with
`mongosh --eval 'rs.initiate({_id:"rs0",members:[{_id:0,host:"localhost:27017"}]})'`. Wait for a primary before running
`npm run test:mongo` from the repository. The tests use an isolated local database.
For the development API, a local URI is `mongodb://127.0.0.1:27017/commerceiq?replicaSet=rs0`.
