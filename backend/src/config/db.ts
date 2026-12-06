import mongoose from 'mongoose';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { env } from './env.js';

let memoryServer: { stop: () => Promise<boolean> } | null = null;

/** Connects to MONGODB_URI, or starts an in-memory MongoDB when none is configured. */
export async function connectDatabase(): Promise<{ inMemory: boolean }> {
  let uri = env.MONGODB_URI;
  let inMemory = false;
  if (!uri) {
    // Keep the downloaded mongod binary in backend/node_modules/.cache regardless of the working directory.
    process.env.MONGOMS_DOWNLOAD_DIR ??= path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../node_modules/.cache/mongodb-memory-server');
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    const server = await MongoMemoryServer.create();
    memoryServer = server;
    uri = server.getUri('campus-foodpool');
    inMemory = true;
  }
  mongoose.set('strictQuery', true);
  await mongoose.connect(uri);
  return { inMemory };
}

export async function disconnectDatabase() {
  await mongoose.disconnect();
  if (memoryServer) await memoryServer.stop();
}
