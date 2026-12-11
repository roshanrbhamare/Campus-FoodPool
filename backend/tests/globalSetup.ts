import { fileURLToPath } from 'node:url';
import { MongoMemoryServer } from 'mongodb-memory-server';

// Use the binary cached in backend/node_modules, whatever directory the tests are launched from
// (e.g. `npm test` at the repo root), instead of re-downloading ~600 MB.
process.env.MONGOMS_DOWNLOAD_DIR ??= fileURLToPath(new URL('../node_modules/.cache/mongodb-memory-server', import.meta.url));

let server: MongoMemoryServer;

export async function setup() {
  server = await MongoMemoryServer.create();
  process.env.TEST_MONGO_URI = server.getUri();
}

export async function teardown() {
  await server?.stop();
}
