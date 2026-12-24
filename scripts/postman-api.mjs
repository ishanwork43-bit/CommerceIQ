import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { createApp } from '../server/app.js';
import { sampleState } from '../phase-1/js/storage.js';
import Product from '../server/models/Product.js';
import SaleRecord from '../server/models/SaleRecord.js';
import User from '../server/models/User.js';

const dbName = 'commerceiq_postman_' + randomUUID();
const email = 'postman@example.test';
const password = randomUUID();
const directory = await mkdtemp(join(tmpdir(), 'commerceiq-postman-'));
const environment = join(directory, 'CommerceIQ.postman_environment.json');
let server;
let readyToSeed = false;

async function seed() {
  await Promise.all([Product.createIndexes(), SaleRecord.createIndexes(), User.createIndexes()]);
  const admin = await User.create({ email, ownerName: 'Test owner', shopName: 'Test shop', passwordHash: await bcrypt.hash(password, 12), role: 'superadmin' });
  const { products, sales } = sampleState();
  const ids = new Map();
  for (const { id, ...product } of products) {
    const saved = await Product.create({ ...product, shopId: admin._id });
    ids.set(id, saved._id);
  }
  await SaleRecord.insertMany(sales.map(({ productId, quantity, date }) => ({
    shopId: admin._id, product: ids.get(productId), quantity, date
  })));
}

async function writeEnvironment() {
  const data = {
    name: 'CommerceIQ local ' + dbName.slice(-8),
    _postman_variable_scope: 'environment',
    values: [
      { key: 'baseUrl', value: 'http://127.0.0.1:4001', enabled: true },
      { key: 'email', value: email, enabled: true },
      { key: 'password', value: password, type: 'secret', enabled: true }
    ]
  };
  await writeFile(environment, JSON.stringify(data, null, 2), { mode: 0o600 });
}

let stop;
const stopped = new Promise(resolve => { stop = resolve; });
process.on('SIGINT', stop);
process.on('SIGTERM', stop);

try {
  // Pin the driver to this local endpoint even if the replica set advertises other hosts.
  await mongoose.connect('mongodb://127.0.0.1:27017', {
    dbName, directConnection: true, serverSelectionTimeoutMS: 5000, autoCreate: false, autoIndex: false
  });
  const db = mongoose.connection.db;
  const hello = await db.admin().command({ hello: 1 });
  if (!hello.setName || !hello.isWritablePrimary || db.databaseName !== dbName) {
    throw new Error('Local primary required');
  }
  readyToSeed = true;
  console.log('Temporary database:', dbName);
  console.log('Temporary directory:', directory);
  await seed();
  const app = createApp({ jwtSecret: randomUUID(), imageDirectory: join(directory, 'images') });
  server = app.listen(4001, '127.0.0.1');
  await once(server, 'listening');
  await writeEnvironment();
  console.log('Postman API ready at http://127.0.0.1:4001');
  console.log('Import environment:', environment);
  console.log('Press Ctrl+C once to stop and clean up.');
  await stopped;
} catch (error) {
  console.error(error.code === 'EADDRINUSE' ? 'Port 4001 is busy.' :
    'Setup failed. Check the local replica-set primary on 127.0.0.1:27017 and temporary file permissions.');
  process.exitCode = 1;
} finally {
  if (server?.listening) await new Promise(resolve => server.close(resolve));
  try {
    if (readyToSeed && mongoose.connection.db?.databaseName === dbName) {
      await mongoose.connection.dropDatabase();
      console.log('Removed', dbName);
    }
  } catch {
    console.error('Cleanup failed. Check the local database', dbName);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
    await rm(directory, { recursive: true, force: true });
  }
}
