import 'dotenv/config';
import mongoose from 'mongoose';
import { createInventoryServer } from './realtime.js';
import { connectDatabase } from './db.js';

const port = Number(process.env.API_PORT || 4000);
if (!Number.isSafeInteger(port) || port < 1 || port > 65535) {
  console.error('API_PORT must be between 1 and 65535.');
  process.exit(1);
}

try {
  await connectDatabase();
  const { server } = createInventoryServer();
  server.listen(port, () => {
    console.log('CommerceIQ API: http://localhost:' + port + '/api/v1/health');
  });
  server.on('error', error => {
    console.error('API startup failed:', error.message);
    process.exitCode = 1;
    void mongoose.disconnect();
  });
} catch (error) {
  console.error('Database connection failed:', error.message);
  process.exitCode = 1;
  await mongoose.disconnect();
}
