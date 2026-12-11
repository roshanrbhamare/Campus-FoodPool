import http from 'node:http';
import { createApp } from './app.js';
import { connectDatabase } from './config/db.js';
import { env } from './config/env.js';
import { attachSockets } from './sockets/index.js';
import { seedIfEmpty } from './seed/seed.js';

async function main() {
  const { inMemory } = await connectDatabase();
  if (inMemory) console.log('⚠  MONGODB_URI not set: using in-memory MongoDB (data resets on restart).');
  if (env.AUTO_SEED || inMemory) {
    const seeded = await seedIfEmpty();
    if (seeded) console.log('🌱 Seeded demo data.');
  }
  const app = createApp();
  const server = http.createServer(app);
  attachSockets(server);
  server.listen(env.PORT, () => {
    console.log(`🍕 Campus FoodPool API on http://localhost:${env.PORT}  (assistant: ${env.GEMINI_API_KEY ? 'Gemini' : 'rules'}, catalogue: ${env.SWIGGY_PROVIDER})`);
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
