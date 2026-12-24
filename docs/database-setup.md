# MongoDB setup

The Express API reads and writes MongoDB through Mongoose. The original Phase 1 browser app still uses LocalStorage.

## New database setup

For a v1.3 database, follow the [upgrade guide](deployment.md#upgrade-from-v13)
first. The seed only adds data to the Super Admin’s shop.

1. Use a MongoDB replica set or Atlas cluster for sales. A standalone server cannot run transactions.
2. If you have no private `.env` yet, run `cp .env.example .env` in the project root.
3. Replace `MONGODB_URI` in `.env` with the actual local/Atlas connection string.
4. Run `npm ci` and follow [admin setup](auth-and-crud.md) for inventory access.
5. Run `npm run db:seed` to add synthetic sample records (idempotent).
6. Run `npm run api:dev` to start the database-backed API.
7. Check `http://localhost:4000/api/v1/health`, then use the [login token](api.md#access-and-login-limits) to test products and forecasts.

For Atlas, create a database user and enable network access for your development IP. Use the connection string from Connect > Drivers. Never share your database credentials or the full URI, and never commit `.env`.

The seed creates demo records without overwriting existing product stocks. MongoDB reads need a live connection; passing unit tests alone does not prove the database is running.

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
