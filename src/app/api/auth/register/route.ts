import crypto from 'node:crypto';
import { db } from '@/db/index.ts';
import { users } from '@/db/schema.ts';
import {
  hashPassword,
  toAuthenticatedUser,
} from '@/lib/auth-server.ts';
import {
  checkSessionConfiguration,
  createSessionResponse,
  isUniqueConstraintError,
} from '@/lib/auth-api.ts';

type RegistrationInput = {
  name: string;
  email: string;
  password: string;
  role: 'PASSENGER' | 'AGENT';
  agencyName?: string;
};

function parseRegistration(value: unknown): RegistrationInput | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  const input = value as Record<string, unknown>;
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
  const password = typeof input.password === 'string' ? input.password : '';
  const role = input.role == null ? 'PASSENGER' : input.role;
  const agencyName = typeof input.agencyName === 'string' ? input.agencyName.trim() : '';

  if (
    name.length < 2 ||
    name.length > 100 ||
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    password.length < 8 ||
    password.length > 128 ||
    (role !== 'PASSENGER' && role !== 'AGENT') ||
    (role === 'AGENT' && (agencyName.length < 2 || agencyName.length > 150))
  ) {
    return null;
  }

  return {
    name,
    email,
    password,
    role,
    agencyName: role === 'AGENT' ? agencyName : undefined,
  };
}

export async function POST(request: Request) {
  let value: unknown;
  try {
    value = await request.json();
  } catch {
    return Response.json({ error: 'Invalid registration details' }, { status: 400 });
  }

  const input = parseRegistration(value);
  if (!input) {
    return Response.json({ error: 'Please provide valid account details' }, { status: 400 });
  }

  const configurationError = checkSessionConfiguration();
  if (configurationError) return configurationError;

  try {
    const [row] = await db
      .insert(users)
      .values({
        uid: crypto.randomUUID(),
        email: input.email,
        passwordHash: hashPassword(input.password),
        name: input.name,
        role: input.role,
        agentAgencyName: input.agencyName ?? null,
        emailVerified: false,
      })
      .returning();

    if (!row) throw new Error('Registration did not return the created account');
    const user = toAuthenticatedUser(row);
    if (!user) throw new Error('Created account has an unsupported role');
    return createSessionResponse(user);
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return Response.json({ error: 'An account with this email already exists' }, { status: 409 });
    }
    console.error('Account registration failed:', error);
    return Response.json({ error: 'Unable to create your account' }, { status: 500 });
  }
}
