import { config } from 'dotenv';
import { defineConfig } from 'prisma/config';

config({ path: ['.env.local', '.env'] });

const isClientGeneration = process.argv.includes('generate');
const databaseUrl =
  process.env.DATABASE_URL?.trim() ||
  (isClientGeneration ? 'postgresql://build:build@localhost:5432/aeronexa_build' : undefined);

if (!databaseUrl) {
  throw new Error('DATABASE_URL is required for Prisma database operations.');
}

const migrationUrl = new URL(process.env.DIRECT_URL?.trim() || databaseUrl);
if (migrationUrl.hostname.endsWith('.neon.tech') && migrationUrl.hostname.includes('-pooler.')) {
  migrationUrl.hostname = migrationUrl.hostname.replace('-pooler.', '.');
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  datasource: {
    url: migrationUrl.toString(),
  },
  migrations: {
    path: 'prisma/migrations',
    seed: 'node prisma/seed.mjs',
  },
});
