import { desc, eq, inArray } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '@/db/index.ts';
import { agentCommissions, bookings, payments, users } from '@/db/schema.ts';
import { authenticateApiRequest, requireApiRole } from '@/lib/api-request-auth.ts';

const AGENT_ROLES = ['AGENT', 'ADMIN'] as const;

export async function GET(request: Request) {
  const auth = await authenticateApiRequest(request);
  if (auth.response) return auth.response;
  const roleError = requireApiRole(auth.user, AGENT_ROLES);
  if (roleError) return roleError;

  try {
    const [bookingRows, commissions] = await Promise.all([
      db
        .select()
        .from(bookings)
        .where(eq(bookings.agentId, auth.user.id))
        .orderBy(desc(bookings.createdAt))
        .limit(100),
      db
        .select()
        .from(agentCommissions)
        .where(eq(agentCommissions.agentId, auth.user.id))
        .orderBy(desc(agentCommissions.createdAt))
        .limit(100),
    ]);
    const bookingIds = bookingRows.map((booking) => booking.id);
    const userIds = [...new Set(bookingRows.map((booking) => booking.userId))];
    const [customers, paymentRows] = await Promise.all([
      userIds.length
        ? db
            .select({
              id: users.id,
              name: users.name,
              email: users.email,
              loyaltyTier: users.loyaltyTier,
            })
            .from(users)
            .where(inArray(users.id, userIds))
        : [],
      bookingIds.length
        ? db.select().from(payments).where(inArray(payments.bookingId, bookingIds))
        : [],
    ]);
    return NextResponse.json(
      { commissions, customers, payments: paymentRows },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch (error) {
    console.error('Could not load agent overview:', error);
    return NextResponse.json({ error: 'Agent overview is temporarily unavailable.' }, { status: 503 });
  }
}
