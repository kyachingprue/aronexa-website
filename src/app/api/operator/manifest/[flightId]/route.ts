import { eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '@/db/index.ts';
import { bookingPassengers, bookings, tickets, users } from '@/db/schema.ts';
import { authenticateApiRequest, requireApiRole } from '@/lib/api-request-auth.ts';

const OPERATOR_ROLES = ['OPERATOR', 'ADMIN'] as const;

export async function GET(
  request: Request,
  { params }: { params: Promise<{ flightId: string }> }
) {
  const auth = await authenticateApiRequest(request);
  if (auth.response) return auth.response;
  const roleError = requireApiRole(auth.user, OPERATOR_ROLES);
  if (roleError) return roleError;

  const flightId = Number((await params).flightId);
  if (!Number.isSafeInteger(flightId) || flightId < 1) {
    return NextResponse.json({ error: 'A valid flight ID is required' }, { status: 400 });
  }

  try {
    const rows = await db
      .select({
        ticket: tickets,
        passenger: bookingPassengers,
        booking: bookings,
        owner: users,
      })
      .from(tickets)
      .innerJoin(bookingPassengers, eq(tickets.passengerId, bookingPassengers.id))
      .innerJoin(bookings, eq(tickets.bookingId, bookings.id))
      .innerJoin(users, eq(bookings.userId, users.id))
      .where(eq(tickets.flightId, flightId));

    return NextResponse.json({
      manifest: rows.map(({ ticket, passenger, booking, owner }) => ({
        ...ticket,
        pnr: booking.pnr,
        passengerName: `${passenger.firstName} ${passenger.lastName}`,
        passengerEmail: owner.email,
        passportNumber: passenger.passportNumber,
        passengerType: passenger.passengerType,
        mealPreference: passenger.mealPreference,
      })),
    }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error(`Could not load manifest for flight ${flightId}:`, error);
    return NextResponse.json({ error: 'Flight manifest is temporarily unavailable.' }, { status: 503 });
  }
}
