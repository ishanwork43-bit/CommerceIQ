# MongoDB setup

The Express API now reads from MongoDB through Mongoose. The original Phase 1 browser app still uses LocalStorage.

## Setup

1. Install/start MongoDB Community locally, or use a MongoDB Atlas cluster.
2. In the project root, run `cp .env.example .env`.
3. Replace `MONGODB_URI` in `.env` with the actual local/Atlas connection string.
4. Run `npm install`.
5. Run `npm run db:seed` to add synthetic sample records (idempotent).
6. Run `npm run api:dev` to start the database-backed API.
7. Test `http://localhost:4000/api/v1/products` and `http://localhost:4000/api/inventory/forecast`.

For Atlas, create a database user and enable network access for your development IP. Use the connection string from Connect > Drivers. Never share your database credentials or the full URI, and never commit `.env`.

The seed creates demo records without overwriting existing product stocks. MongoDB reads need a live connection; passing unit tests alone does not prove the database is running.

JWT authentication, secure write routes, Multer uploads, and React integration are still pending.
