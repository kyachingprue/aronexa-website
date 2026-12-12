import { and, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '@/db/index.ts';
import { notifications } from '@/db/schema.ts';
import { getBearerToken, readSessionCookie } from '@/lib/auth-api.ts';
import { resolveUserFromToken } from '@/lib/auth-server.ts';

export async function PATCH(request: Request) {
  const token = getBearerToken(request) ?? readSessionCookie(request);
  if (!token) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  let user;
  try {
    user = await resolveUserFromToken(token);
  } catch (error) {
    console.error('Could not authenticate notification update:', error);
    return NextResponse.json(
      { error: 'Notifications are temporarily unavailable.' },
      { status: 503 }
    );
  }
  if (!user) {
    return NextResponse.json({ error: 'Invalid or expired session' }, { status: 401 });
  }

  try {
    const updatedNotifications = await db
      .update(notifications)
      .set({ isRead: true })
      .where(and(eq(notifications.userId, user.id), eq(notifications.isRead, false)))
      .returning({ id: notifications.id });

    return NextResponse.json({ ok: true, updatedCount: updatedNotifications.length });
  } catch (error) {
    console.error('Could not mark notifications as read:', error);
    return NextResponse.json(
      { error: 'Notifications could not be updated.' },
      { status: 503 }
    );
  }
}
