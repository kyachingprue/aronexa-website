import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { normalizeDatabaseUrl } from '../lib/database-url.ts';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

export const createPool = () => {
  if (!global._postgresPool) {
    const databaseUrl = normalizeDatabaseUrl(process.env.DATABASE_URL);
    let connectionString = databaseUrl;
    if (databaseUrl) {
      try {
        const url = new URL(databaseUrl);
        if (url.searchParams.get('uselibpqcompat') !== 'true') {
          const sslMode = url.searchParams.get('sslmode');
          if (sslMode === 'prefer' || sslMode === 'require' || sslMode === 'verify-ca') {
            // Keep the driver's current strict verification behavior without its sslmode deprecation warning.
            url.searchParams.set('sslmode', 'verify-full');
            url.searchParams.delete('uselibpqcompat');
          }
        }
        connectionString = url.toString();
      } catch {
        throw new Error('DATABASE_URL must be a valid PostgreSQL connection URL.');
      }
    }

    const connectionOptions = connectionString
      ? { connectionString }
      : {
          host: process.env.SQL_HOST,
          user: process.env.SQL_USER,
          password: process.env.SQL_PASSWORD,
          database: process.env.SQL_DB_NAME,
        };
    global._postgresPool = new Pool({
      ...connectionOptions,
      max: 10,
      connectionTimeoutMillis: 30000,
      idleTimeoutMillis: 300000,
      keepAlive: true,
      keepAliveInitialDelayMillis: 10000,
    });

    global._postgresPool.on('error', (err) => {
      console.error('Unexpected error on idle SQL pool client:', err);
    });
  }
  return global._postgresPool;
};

export const pool = createPool();
export const db = drizzle(pool, { schema });
