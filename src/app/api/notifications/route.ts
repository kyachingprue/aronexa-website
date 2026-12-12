import { desc, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '@/db/index.ts';
import { notifications } from '@/db/schema.ts';
import { getBearerToken, readSessionCookie } from '@/lib/auth-api.ts';
import { resolveUserFromToken } from '@/lib/auth-server.ts';

export async function GET(request: Request) {
  const token = getBearerToken(request) ?? readSessionCookie(request);
  if (!token) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  try {
    const user = await resolveUserFromToken(token);
    if (!user) {
      return NextResponse.json({ error: 'Invalid or expired session' }, { status: 401 });
    }

    const userNotifications = await db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, user.id))
      .orderBy(desc(notifications.createdAt))
      .limit(100);

    return NextResponse.json(
      { notifications: userNotifications },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch (error) {
    console.error('Could not load notifications:', error);
    return NextResponse.json({ error: 'Notifications are temporarily unavailable.' }, { status: 503 });
  }
}
