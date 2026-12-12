import { eq } from 'drizzle-orm';
import { db } from '@/db/index.ts';
import { users } from '@/db/schema.ts';
import { getBearerToken, serializeAuthenticatedUser } from '@/lib/auth-api.ts';
import { resolveUserFromToken, toAuthenticatedUser } from '@/lib/auth-server.ts';
import { isDatabaseUnavailableError } from '@/lib/database-errors.ts';

const PROFILE_GENDERS = ['Female', 'Male', 'Non-binary', 'Prefer not to say'];
const CURRENCIES = ['USD', 'EUR', 'GBP', 'SGD', 'JPY', 'CHF'];

type ProfileUpdates = Partial<typeof users.$inferInsert>;

async function authenticate(request: Request) {
  const token = getBearerToken(request);
  if (!token) return { response: Response.json({ error: 'Authentication required' }, { status: 401 }) };

  const user = await resolveUserFromToken(token);
  if (!user) return { response: Response.json({ error: 'Invalid or expired session' }, { status: 401 }) };
  return { user };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normalizeOptionalText(value: unknown, maxLength: number): string | null | undefined {
  if (value === null) return null;
  if (typeof value !== 'string') return undefined;
  const normalized = value.trim();
  if (normalized.length > maxLength) return undefined;
  return normalized || null;
}

function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value &&
    value <= new Date().toISOString().slice(0, 10)
  );
}

function parseProfileUpdates(value: unknown): ProfileUpdates | null {
  if (!isRecord(value)) return null;
  const updates: ProfileUpdates = {};

  if ('name' in value) {
    if (typeof value.name !== 'string') return null;
    const name = value.name.trim();
    if (name.length < 2 || name.length > 100) return null;
    updates.name = name;
  }

  const textFields = [
    ['phone', 'phone', 40],
    ['gender', 'gender', 40],
    ['nationality', 'nationality', 100],
    ['address', 'address', 200],
    ['city', 'city', 100],
    ['country', 'country', 100],
  ] as const;
  for (const [inputKey, column, maxLength] of textFields) {
    if (!(inputKey in value)) continue;
    const normalized = normalizeOptionalText(value[inputKey], maxLength);
    if (normalized === undefined) return null;
    if (column === 'gender' && normalized !== null && !PROFILE_GENDERS.includes(normalized)) return null;
    updates[column] = normalized;
  }

  if ('dateOfBirth' in value) {
    const dateOfBirth = normalizeOptionalText(value.dateOfBirth, 10);
    if (dateOfBirth === undefined || (dateOfBirth !== null && !isValidDate(dateOfBirth))) return null;
    updates.dateOfBirth = dateOfBirth;
  }

  if ('avatarUrl' in value) {
    const avatarUrl = normalizeOptionalText(value.avatarUrl, 2048);
    if (avatarUrl === undefined) return null;
    if (avatarUrl !== null) {
      try {
        const url = new URL(avatarUrl);
        if (url.protocol !== 'https:' || url.hostname !== 'i.ibb.co') return null;
      } catch {
        return null;
      }
    }
    updates.avatarUrl = avatarUrl;
  }

  if ('preferredCurrency' in value) {
    if (typeof value.preferredCurrency !== 'string' || !CURRENCIES.includes(value.preferredCurrency)) {
      return null;
    }
    updates.preferredCurrency = value.preferredCurrency;
  }

  if ('preferredLanguage' in value) {
    if (typeof value.preferredLanguage !== 'string' || !/^[a-z]{2}(-[A-Z]{2})?$/.test(value.preferredLanguage)) {
      return null;
    }
    updates.preferredLanguage = value.preferredLanguage;
  }

  if ('favoriteDestinations' in value) {
    if (
      !Array.isArray(value.favoriteDestinations) ||
      value.favoriteDestinations.length > 20 ||
      !value.favoriteDestinations.every(
        (destination) => typeof destination === 'string' && /^[a-z0-9]{2,4}$/i.test(destination)
      )
    ) {
      return null;
    }
    updates.favoriteDestinations = JSON.stringify(
      [...new Set(value.favoriteDestinations.map((destination) => destination.toUpperCase()))]
    );
  }

  return Object.keys(updates).length ? updates : null;
}

export async function GET(request: Request) {
  try {
    const auth = await authenticate(request);
    if ('response' in auth) return auth.response;

    const [row] = await db.select().from(users).where(eq(users.id, auth.user.id)).limit(1);
    if (!row || !row.isActive) {
      return Response.json({ error: 'Account is unavailable' }, { status: 404 });
    }
    const user = toAuthenticatedUser(row);
    if (!user) return Response.json({ error: 'Account role is invalid' }, { status: 403 });
    return Response.json({ user: serializeAuthenticatedUser(user) });
  } catch (error) {
    console.error('Could not load passenger profile:', error);
    if (isDatabaseUnavailableError(error)) {
      return Response.json({ error: 'Database is temporarily unavailable. Please retry shortly.' }, { status: 503 });
    }
    return Response.json({ error: 'Unable to load your profile' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  let value: unknown;
  try {
    value = await request.json();
  } catch {
    return Response.json({ error: 'Invalid profile details' }, { status: 400 });
  }
  const updates = parseProfileUpdates(value);
  if (!updates) {
    return Response.json({ error: 'Please provide valid profile information' }, { status: 400 });
  }

  try {
    const auth = await authenticate(request);
    if ('response' in auth) return auth.response;

    const [row] = await db
      .update(users)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(users.id, auth.user.id))
      .returning();
    if (!row || !row.isActive) {
      return Response.json({ error: 'Account is unavailable' }, { status: 404 });
    }
    const user = toAuthenticatedUser(row);
    if (!user) return Response.json({ error: 'Account role is invalid' }, { status: 403 });
    return Response.json({ user: serializeAuthenticatedUser(user) });
  } catch (error) {
    console.error('Could not update passenger profile:', error);
    if (isDatabaseUnavailableError(error)) {
      return Response.json({ error: 'Database is temporarily unavailable. Please retry shortly.' }, { status: 503 });
    }
    return Response.json({ error: 'Unable to save your profile' }, { status: 500 });
  }
}
