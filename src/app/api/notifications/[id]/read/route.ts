import { and, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '@/db/index.ts';
import { notifications } from '@/db/schema.ts';
import { getBearerToken, readSessionCookie } from '@/lib/auth-api.ts';
import { resolveUserFromToken } from '@/lib/auth-server.ts';

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const token = getBearerToken(request) ?? readSessionCookie(request);
  if (!token) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  let user;
  try {
    user = await resolveUserFromToken(token);
  } catch (error) {
    console.error('Could not authenticate notification update:', error);
    return NextResponse.json({ error: 'Notifications are temporarily unavailable.' }, { status: 503 });
  }
  if (!user) {
    return NextResponse.json({ error: 'Invalid or expired session' }, { status: 401 });
  }

  const { id: rawId } = await params;
  const id = Number(rawId);
  if (!Number.isSafeInteger(id) || id < 1) {
    return NextResponse.json({ error: 'A valid notification ID is required' }, { status: 400 });
  }

  try {
    const [updatedNotification] = await db
      .update(notifications)
      .set({ isRead: true })
      .where(and(eq(notifications.id, id), eq(notifications.userId, user.id)))
      .returning({ id: notifications.id });

    if (!updatedNotification) {
      return NextResponse.json({ error: 'Notification not found' }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error(`Could not mark notification ${id} as read:`, error);
    return NextResponse.json({ error: 'Notification could not be updated.' }, { status: 503 });
  }
}
