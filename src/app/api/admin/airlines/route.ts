import { NextResponse } from 'next/server';
import { db } from '@/db/index.ts';
import { airlines, auditLogs } from '@/db/schema.ts';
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
    return NextResponse.json({ error: 'Invalid airline details' }, { status: 400 });
  }
  if (
    !isRecord(body) ||
    typeof body.code !== 'string' ||
    !/^[A-Z0-9]{2,3}$/i.test(body.code.trim()) ||
    typeof body.name !== 'string' ||
    !body.name.trim() ||
    body.name.trim().length > 150 ||
    typeof body.country !== 'string' ||
    !body.country.trim() ||
    body.country.trim().length > 100 ||
    (body.alliance !== undefined && typeof body.alliance !== 'string') ||
    (body.logoColor !== undefined && (typeof body.logoColor !== 'string' || !/^#[0-9a-f]{6}$/i.test(body.logoColor)))
  ) {
    return NextResponse.json({ error: 'Invalid airline details' }, { status: 400 });
  }
  const code = body.code.trim().toUpperCase();
  const name = body.name.trim();
  const country = body.country.trim();
  const alliance = typeof body.alliance === 'string' && body.alliance.trim()
    ? body.alliance.trim()
    : 'AeroNexa Alliance';
  const logoColor = typeof body.logoColor === 'string' ? body.logoColor : '#0284C7';

  try {
    const airline = await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(airlines)
        .values({
          code,
          name,
          country,
          alliance,
          logoColor,
        })
        .returning();
      await tx.insert(auditLogs).values({
        actorId: auth.user.id,
        actorEmail: auth.user.email,
        actorRole: auth.user.role,
        action: 'AIRLINE_CREATED',
        resourceType: 'AIRLINE',
        resourceId: String(created.id),
        details: JSON.stringify({ code: created.code, name: created.name }),
      });
      return created;
    });
    return NextResponse.json({ airline }, { status: 201 });
  } catch (error) {
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === '23505'
    ) {
      return NextResponse.json({ error: 'An airline with this code already exists.' }, { status: 409 });
    }
    console.error('Could not create airline:', error);
    return NextResponse.json({ error: 'Airline could not be created.' }, { status: 503 });
  }
}
