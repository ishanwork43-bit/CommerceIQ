import 'dotenv/config';
import mongoose from 'mongoose';
import { access } from 'node:fs/promises';
import { createInventoryServer } from './realtime.js';
import { hasSafeSecret } from './auth.js';
import { connectDatabase } from './db.js';

const port = Number(process.env.PORT || process.env.API_PORT || 4000);
const render = process.env.RENDER === 'true';
const production = render || process.env.NODE_ENV === 'production';
if (!Number.isSafeInteger(port) || port < 1 || port > 65535) {
  console.error('PORT or API_PORT must be between 1 and 65535.');
  process.exit(1);
}

try {
  if (production) {
    if (!hasSafeSecret(process.env.JWT_SECRET)) throw new Error('Invalid JWT configuration');
    await access(new URL('../client/dist/index.html', import.meta.url));
  }
  await connectDatabase();
  const { server } = createInventoryServer({ production, render });
  server.listen(port, '0.0.0.0', () => {
    console.log('CommerceIQ listening on port ' + port);
  });
  server.on('error', () => {
    console.error('API startup failed. Check the listening port.');
    process.exitCode = 1;
    void mongoose.disconnect();
  });
} catch {
  console.error('Startup failed. Check the database, JWT secret and production client build.');
  process.exitCode = 1;
  await mongoose.disconnect();
}
