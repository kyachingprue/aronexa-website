import type { AuthenticatedUser } from './auth-server.ts';
import { assertSessionSecretConfigured, signSessionToken } from './auth-server.ts';

export const SESSION_COOKIE_NAME = 'aeronexa_session';
export const SESSION_TTL_SECONDS = 60 * 60 * 24;

export function checkSessionConfiguration(): Response | null {
  try {
    assertSessionSecretConfigured();
    return null;
  } catch (error) {
    console.error('Authentication session configuration error:', error);
    return Response.json(
      { error: 'Authentication is unavailable because SESSION_SECRET is not configured' },
      { status: 503 }
    );
  }
}

export function readSessionCookie(request: Request): string | null {
  const cookies = request.headers.get('cookie');
  if (!cookies) return null;

  const entry = cookies.split(';').map((part) => part.trim()).find((part) =>
    part.startsWith(`${SESSION_COOKIE_NAME}=`)
  );
  if (!entry) return null;

  try {
    return decodeURIComponent(entry.slice(SESSION_COOKIE_NAME.length + 1));
  } catch {
    return null;
  }
}

function sessionCookie(token: string, maxAge: number): string {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

export function clearSessionCookie(): string {
  return sessionCookie('', 0);
}

export function getBearerToken(request: Request): string | null {
  const authorization = request.headers.get('authorization');
  if (!authorization?.startsWith('Bearer ')) return null;
  return authorization.slice('Bearer '.length).trim() || null;
}

export function serializeAuthenticatedUser(user: AuthenticatedUser) {
  return {
    id: user.id,
    uid: user.uid,
    email: user.email,
    name: user.name,
    avatarUrl: user.avatarUrl,
    role: user.role,
    phone: user.phone,
    dateOfBirth: user.dateOfBirth,
    gender: user.gender,
    nationality: user.nationality,
    address: user.address,
    city: user.city,
    country: user.country,
    loyaltyPoints: user.loyaltyPoints,
    loyaltyTier: user.loyaltyTier,
    preferredCurrency: user.preferredCurrency,
    preferredLanguage: user.preferredLanguage,
    airlineCode: user.airlineCode,
    agentAgencyName: user.agentAgencyName,
    commissionRate: user.commissionRate,
    favoriteDestinations: user.favoriteDestinations,
  };
}

export function createSessionResponse(user: AuthenticatedUser): Response {
  const token = signSessionToken({
    userId: user.id,
    uid: user.uid,
    email: user.email,
    role: user.role,
  }, SESSION_TTL_SECONDS);

  return Response.json(
    { user: serializeAuthenticatedUser(user), token },
    { headers: { 'Set-Cookie': sessionCookie(token, SESSION_TTL_SECONDS) } }
  );
}

export function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === '23505'
  );
}
