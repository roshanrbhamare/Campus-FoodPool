import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { env } from '../config/env.js';
import { resetDemo } from './seed.js';

if (!env.MONGODB_URI) {
  console.log('MONGODB_URI is empty: the in-memory database is seeded automatically when the server starts. Nothing to do.');
  process.exit(0);
}
await connectDatabase();
console.log(await resetDemo());
await disconnectDatabase();
