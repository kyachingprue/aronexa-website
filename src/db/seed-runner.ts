import { config } from 'dotenv';

config({ path: ['.env.local', '.env'] });

const [{ ensureSeeded }, { pool }] = await Promise.all([
  import('./seed.ts'),
  import('./index.ts'),
]);

try {
  await ensureSeeded();
  console.log('Seeded AeroNexa PostgreSQL flight inventory.');
} finally {
  await pool.end();
}
