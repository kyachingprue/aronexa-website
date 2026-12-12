import { eq } from 'drizzle-orm';
import { db } from '@/db/index.ts';
import { users } from '@/db/schema.ts';
import {
  toAuthenticatedUser,
  verifyPassword,
} from '@/lib/auth-server.ts';
import { checkSessionConfiguration, createSessionResponse } from '@/lib/auth-api.ts';

export async function POST(request: Request) {
  let value: unknown;
  try {
    value = await request.json();
  } catch {
    return Response.json({ error: 'Email and password are required' }, { status: 400 });
  }

  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return Response.json({ error: 'Email and password are required' }, { status: 400 });
  }
  const input = value as Record<string, unknown>;
  const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
  const password = typeof input.password === 'string' ? input.password : '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length === 0 || password.length > 128) {
    return Response.json({ error: 'Email and password are required' }, { status: 400 });
  }

  const configurationError = checkSessionConfiguration();
  if (configurationError) return configurationError;

  try {
    const [row] = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (!row || !row.passwordHash || !verifyPassword(password, row.passwordHash) || !row.isActive) {
      return Response.json({ error: 'Invalid email or password' }, { status: 401 });
    }

    const user = toAuthenticatedUser(row);
    if (!user) return Response.json({ error: 'This account has an invalid role' }, { status: 403 });
    return createSessionResponse(user);
  } catch (error) {
    console.error('Account sign-in failed:', error);
    return Response.json({ error: 'Unable to sign in right now' }, { status: 500 });
  }
}
