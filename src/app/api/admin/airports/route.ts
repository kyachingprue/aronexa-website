import { NextResponse } from 'next/server';
import { db } from '@/db/index.ts';
import { airports, auditLogs } from '@/db/schema.ts';
import { authenticateApiRequest, requireApiRole } from '@/lib/api-request-auth.ts';

const ADMIN_ROLES = ['ADMIN'] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export async function POST(request: Request) {
  const auth = await authenticateApiRequest(request);
  if (auth.response) return auth.response;
  const roleError = requireApiRole(auth.user, ADMIN_ROLES);
  if (roleError) return roleError;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid airport details' }, { status: 400 });
  }
  if (
    !isRecord(body) ||
    typeof body.code !== 'string' ||
    !/^[A-Z]{3}$/i.test(body.code.trim()) ||
    typeof body.name !== 'string' ||
    !body.name.trim() ||
    body.name.trim().length > 150 ||
    typeof body.city !== 'string' ||
    !body.city.trim() ||
    body.city.trim().length > 100 ||
    typeof body.country !== 'string' ||
    !body.country.trim() ||
    body.country.trim().length > 100 ||
    typeof body.timezone !== 'string' ||
    !body.timezone.trim() ||
    body.timezone.trim().length > 100 ||
    (body.terminals !== undefined && typeof body.terminals !== 'string') ||
    typeof body.latitude !== 'number' ||
    !Number.isFinite(body.latitude) ||
    body.latitude < -90 ||
    body.latitude > 90 ||
    typeof body.longitude !== 'number' ||
    !Number.isFinite(body.longitude) ||
    body.longitude < -180 ||
    body.longitude > 180
  ) {
    return NextResponse.json({ error: 'Invalid airport details, including coordinates.' }, { status: 400 });
  }
  const code = body.code.trim().toUpperCase();
  const name = body.name.trim();
  const city = body.city.trim();
  const country = body.country.trim();
  const timezone = body.timezone.trim();
  const terminals = typeof body.terminals === 'string' && body.terminals.trim()
    ? body.terminals.trim()
    : 'T1';
  const latitude = Number(body.latitude).toFixed(6);
  const longitude = Number(body.longitude).toFixed(6);

  try {
    const airport = await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(airports)
        .values({
          code,
          name,
          city,
          country,
          timezone,
          terminals,
          latitude,
          longitude,
        })
        .returning();
      await tx.insert(auditLogs).values({
        actorId: auth.user.id,
        actorEmail: auth.user.email,
        actorRole: auth.user.role,
        action: 'AIRPORT_CREATED',
        resourceType: 'AIRPORT',
        resourceId: String(created.id),
        details: JSON.stringify({ code: created.code, name: created.name }),
      });
      return created;
    });
    return NextResponse.json({ airport }, { status: 201 });
  } catch (error) {
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === '23505'
    ) {
      return NextResponse.json({ error: 'An airport with this code already exists.' }, { status: 409 });
    }
    console.error('Could not create airport:', error);
    return NextResponse.json({ error: 'Airport could not be created.' }, { status: 503 });
  }
}
