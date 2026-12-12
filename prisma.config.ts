import { config } from 'dotenv';
import { defineConfig } from 'prisma/config';
import { normalizeDatabaseUrl } from './src/lib/database-url.ts';

config({ path: ['.env.local', '.env'] });

const isClientGeneration = process.argv.includes('generate');
const buildDatabaseUrl = 'postgresql://build:build@localhost:5432/aeronexa_build';
const configuredDatabaseUrl = normalizeDatabaseUrl(process.env.DATABASE_URL);
const databaseUrl = isClientGeneration ? buildDatabaseUrl : configuredDatabaseUrl;
const directUrl = isClientGeneration ? undefined : normalizeDatabaseUrl(process.env.DIRECT_URL);

if (databaseUrl) process.env.DATABASE_URL = databaseUrl;
if (isClientGeneration) {
  delete process.env.DIRECT_URL;
} else if (directUrl) {
  process.env.DIRECT_URL = directUrl;
}

if (!databaseUrl) {
  throw new Error('DATABASE_URL is required for Prisma database operations.');
}

let migrationUrl: URL;
try {
  migrationUrl = new URL(directUrl || databaseUrl);
} catch {
  const variableName = directUrl ? 'DIRECT_URL' : 'DATABASE_URL';
  throw new Error(
    `${variableName} must be a valid PostgreSQL URL. Remove any wrapping quotes from the Vercel environment value.`
  );
}
if (migrationUrl.protocol !== 'postgres:' && migrationUrl.protocol !== 'postgresql:') {
  const variableName = directUrl ? 'DIRECT_URL' : 'DATABASE_URL';
  throw new Error(`${variableName} must use the postgres:// or postgresql:// scheme.`);
}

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
