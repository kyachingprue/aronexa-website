import { desc, eq, or } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '@/db/index.ts';
import { bookings, refunds } from '@/db/schema.ts';
import { authenticateApiRequest, requireApiRole } from '@/lib/api-request-auth.ts';

const REFUND_ROLES = ['PASSENGER', 'AGENT', 'SUPPORT', 'ADMIN'] as const;
const STAFF_ROLES = ['SUPPORT', 'ADMIN'] as const;

export async function GET(request: Request) {
  const auth = await authenticateApiRequest(request);
  if (auth.response) return auth.response;
  const roleError = requireApiRole(auth.user, REFUND_ROLES);
  if (roleError) return roleError;

  try {
    const query = db
      .select({ refund: refunds, booking: bookings })
      .from(refunds)
      .innerJoin(bookings, eq(refunds.bookingId, bookings.id))
      .orderBy(desc(refunds.createdAt))
      .limit(100);
    const rows = STAFF_ROLES.includes(auth.user.role as (typeof STAFF_ROLES)[number])
      ? await query
      : auth.user.role === 'AGENT'
        ? await query.where(or(eq(bookings.userId, auth.user.id), eq(bookings.agentId, auth.user.id)))
        : await query.where(eq(refunds.userId, auth.user.id));

    return NextResponse.json({
      refunds: rows.map(({ refund, booking }) => ({
        ...refund,
        pnr: booking.pnr,
        tierRule: 'Cancellation policy based on departure time',
      })),
    }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('Could not load refunds:', error);
    return NextResponse.json({ error: 'Refunds are temporarily unavailable.' }, { status: 503 });
  }
}
