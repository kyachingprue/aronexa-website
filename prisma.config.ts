import { config } from 'dotenv';
import { defineConfig, env } from 'prisma/config';

config({ path: ['.env.local', '.env'] });

const databaseUrl = env('DATABASE_URL');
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
