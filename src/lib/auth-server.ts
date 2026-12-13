import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { users } from '../db/schema.ts';

export type UserRole = 'PASSENGER' | 'AGENT' | 'OPERATOR' | 'SUPPORT' | 'ADMIN';

const USER_ROLES: UserRole[] = ['PASSENGER', 'AGENT', 'OPERATOR', 'SUPPORT', 'ADMIN'];

function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error('SESSION_SECRET must be configured with at least 32 characters');
  }
  return secret;
}

export function assertSessionSecretConfigured(): void {
  getSessionSecret();
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

interface SessionTokenPayload {
  userId: number;
  uid: string;
  email: string;
  role: UserRole;
  exp: number;
}

export function signSessionToken(payload: Omit<SessionTokenPayload, 'exp'>, ttlSeconds = 60 * 60 * 24): string {
  const fullPayload: SessionTokenPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
  const sig = crypto.createHmac('sha256', getSessionSecret()).update(encoded).digest('base64url');
  return `ax_${encoded}.${sig}`;
}

export function verifySessionToken(token: string): SessionTokenPayload | null {
  if (!token.startsWith('ax_')) return null;
  const raw = token.slice(3);
  const dotIdx = raw.indexOf('.');
  if (dotIdx === -1) return null;
  const encoded = raw.slice(0, dotIdx);
  const sig = raw.slice(dotIdx + 1);
  const expectedSig = crypto.createHmac('sha256', getSessionSecret()).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionTokenPayload;
    if (!parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export interface AuthenticatedUser {
  id: number;
  uid: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  role: UserRole;
  phone: string | null;
  dateOfBirth: string | null;
  gender: string | null;
  nationality: string | null;
  address: string | null;
  city: string | null;
  country: string | null;
  loyaltyPoints: number;
  loyaltyTier: string;
  preferredCurrency: string;
  preferredLanguage: string;
  airlineCode: string | null;
  agentAgencyName: string | null;
  commissionRate: string | null;
  favoriteDestinations: string[];
}

export interface AuthRequest extends Request {
  currentUser?: AuthenticatedUser;
}

function isUserRole(role: string): role is UserRole {
  return USER_ROLES.includes(role as UserRole);
}

function parseFavoriteDestinations(value: string | null): string[] {
  if (!value) return [];
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) && parsed.every((item) => typeof item === 'string') ? parsed : [];
  } catch {
    return [];
  }
}

export function toAuthenticatedUser(user: typeof users.$inferSelect): AuthenticatedUser | null {
  if (!isUserRole(user.role)) return null;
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
    favoriteDestinations: parseFavoriteDestinations(user.favoriteDestinations),
  };
}

export async function resolveUserFromToken(token: string): Promise<AuthenticatedUser | null> {
  // 1. Check signed AeroNexa session token
  if (token.startsWith('ax_')) {
    const session = verifySessionToken(token);
    if (!session) return null;
    const rows = await db.select().from(users).where(eq(users.id, session.userId)).limit(1);
    const u = rows[0];
    if (!u || !u.isActive) return null;
    return toAuthenticatedUser(u);
  }

  // 2. Otherwise verify Firebase ID Token via Firebase Admin
  let decoded: DecodedIdToken;
  try {
    const { adminAuth } = await import('./firebase-admin.ts');
    decoded = await adminAuth.verifyIdToken(token);
  } catch {
    return null;
  }

  const email = (decoded.email || `${decoded.uid}@aeronexa.local`).toLowerCase();
  const displayName = decoded.name || email.split('@')[0];
  const upserted = await db
    .insert(users)
    .values({
      uid: decoded.uid,
      email,
      name: displayName,
      emailVerified: Boolean(decoded.email_verified ?? true),
    })
    .onConflictDoUpdate({
      target: users.uid,
      set: {
        email,
        updatedAt: new Date(),
      },
    })
    .returning();

  const u = upserted[0];
  if (!u || !u.isActive) return null;
  return toAuthenticatedUser(u);
}

export async function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  const token = header.slice('Bearer '.length).trim();
  try {
    const user = await resolveUserFromToken(token);
    if (!user) {
      return res.status(401).json({ error: 'Invalid or expired session token' });
    }
    req.currentUser = user;
    next();
  } catch (err) {
    console.error('Auth verification failed:', err);
    return res.status(401).json({ error: 'Authentication verification failed' });
  }
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.currentUser) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    if (!allowedRoles.includes(req.currentUser.role)) {
      return res.status(403).json({
        error: `Forbidden: requires one of [${allowedRoles.join(', ')}]`,
      });
    }
    next();
  };
}
