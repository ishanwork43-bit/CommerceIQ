import mongoose from 'mongoose';

export async function connectDatabase() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI is missing. Copy .env.example to .env and set the database URL.');
  const options = { serverSelectionTimeoutMS: 8000 };
  if (process.env.RENDER === 'true') options.dbName = 'commerceiq_demo';
  await mongoose.connect(uri, options);
  return mongoose.connection;
}
