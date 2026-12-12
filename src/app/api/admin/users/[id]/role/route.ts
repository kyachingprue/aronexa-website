import { eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '@/db/index.ts';
import { auditLogs, users } from '@/db/schema.ts';
import { authenticateApiRequest, requireApiRole } from '@/lib/api-request-auth.ts';

const ADMIN_ROLES = ['ADMIN'] as const;
const USER_ROLES = ['PASSENGER', 'AGENT', 'OPERATOR', 'SUPPORT', 'ADMIN'];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await authenticateApiRequest(request);
  if (auth.response) return auth.response;
  const roleError = requireApiRole(auth.user, ADMIN_ROLES);
  if (roleError) return roleError;

  const id = Number((await params).id);
  if (!Number.isSafeInteger(id) || id < 1) {
    return NextResponse.json({ error: 'A valid user ID is required' }, { status: 400 });
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid user update' }, { status: 400 });
  }
  if (
    !isRecord(body) ||
    (body.role === undefined && body.isActive === undefined) ||
    (body.role !== undefined && (typeof body.role !== 'string' || !USER_ROLES.includes(body.role))) ||
    (body.isActive !== undefined && typeof body.isActive !== 'boolean')
  ) {
    return NextResponse.json({ error: 'Invalid user update' }, { status: 400 });
  }
  if (id === auth.user.id && body.isActive === false) {
    return NextResponse.json({ error: 'You cannot deactivate your own administrator account.' }, { status: 409 });
  }

  try {
    const patch: { role?: string; isActive?: boolean; updatedAt: Date } = { updatedAt: new Date() };
    if (typeof body.role === 'string') patch.role = body.role;
    if (typeof body.isActive === 'boolean') patch.isActive = body.isActive;
    const updated = await db.transaction(async (tx) => {
      const [user] = await tx
        .update(users)
        .set(patch)
        .where(eq(users.id, id))
        .returning({ id: users.id, email: users.email, role: users.role, isActive: users.isActive });
      if (!user) return null;

      await tx.insert(auditLogs).values({
        actorId: auth.user.id,
        actorEmail: auth.user.email,
        actorRole: auth.user.role,
        action: 'USER_ACCESS_UPDATED',
        resourceType: 'USER',
        resourceId: String(id),
        details: JSON.stringify({ role: user.role, isActive: user.isActive }),
      });
      return user;
    });
    if (!updated) return NextResponse.json({ error: 'User not found' }, { status: 404 });
    return NextResponse.json({ user: updated });
  } catch (error) {
    console.error(`Could not update user access for ${id}:`, error);
    return NextResponse.json({ error: 'User access could not be updated.' }, { status: 503 });
  }
}
