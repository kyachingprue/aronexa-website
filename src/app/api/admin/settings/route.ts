import { NextResponse } from 'next/server';
import { db } from '@/db/index.ts';
import { auditLogs, platformSettings } from '@/db/schema.ts';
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
    return NextResponse.json({ error: 'Invalid platform setting' }, { status: 400 });
  }
  if (
    !isRecord(body) ||
    typeof body.key !== 'string' ||
    !/^[a-z][a-z0-9_]{1,99}$/i.test(body.key) ||
    typeof body.value !== 'string' ||
    body.value.length > 4000
  ) {
    return NextResponse.json({ error: 'Invalid platform setting' }, { status: 400 });
  }
  const key = body.key;
  const value = body.value;

  try {
    const setting = await db.transaction(async (tx) => {
      const [saved] = await tx
        .insert(platformSettings)
        .values({ key, value })
        .onConflictDoUpdate({
          target: platformSettings.key,
          set: { value, updatedAt: new Date() },
        })
        .returning();
      await tx.insert(auditLogs).values({
        actorId: auth.user.id,
        actorEmail: auth.user.email,
        actorRole: auth.user.role,
        action: 'PLATFORM_SETTING_UPDATED',
        resourceType: 'PLATFORM_SETTING',
        resourceId: saved.key,
        details: JSON.stringify({ key: saved.key }),
      });
      return saved;
    });
    return NextResponse.json({ setting });
  } catch (error) {
    console.error('Could not update platform setting:', error);
    return NextResponse.json({ error: 'Platform setting could not be saved.' }, { status: 503 });
  }
}
