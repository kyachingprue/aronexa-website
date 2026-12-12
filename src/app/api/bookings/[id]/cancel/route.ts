import { and, eq, inArray, or, sql } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '@/db/index.ts';
import {
  bookingPassengers,
  bookings,
  flights,
  notifications,
  payments,
  refunds,
  seatLocks,
  tickets,
} from '@/db/schema.ts';
import { authenticateApiRequest } from '@/lib/api-request-auth.ts';
import { calculateRefundAmount } from '@/lib/business-logic.ts';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await authenticateApiRequest(request);
  if (auth.response) return auth.response;

  const id = Number((await params).id);
  if (!Number.isSafeInteger(id) || id < 1) {
    return NextResponse.json({ error: 'A valid booking ID is required' }, { status: 400 });
  }

  let reason = 'Passenger cancellation';
  try {
    const body: unknown = await request.json();
    if (isRecord(body) && typeof body.reason === 'string' && body.reason.trim()) {
      reason = body.reason.trim().slice(0, 500);
    }
  } catch {
    // The reason is optional; cancellation still proceeds without a request body.
  }

  try {
    const result = await db.transaction(async (tx) => {
      const ownerCondition =
        auth.user.role === 'ADMIN' || auth.user.role === 'SUPPORT'
          ? undefined
          : auth.user.role === 'AGENT'
            ? or(eq(bookings.userId, auth.user.id), eq(bookings.agentId, auth.user.id))
            : eq(bookings.userId, auth.user.id);
      const bookingCondition = ownerCondition
        ? and(eq(bookings.id, id), ownerCondition)
        : eq(bookings.id, id);
      const [booking] = await tx
        .select()
        .from(bookings)
        .where(bookingCondition)
        .for('update')
        .limit(1);
      if (!booking) return { kind: 'not_found' as const };
      if (booking.status !== 'CONFIRMED' || booking.paymentStatus !== 'PAID') {
        return { kind: 'conflict' as const };
      }

      const [flight] = await tx
        .select()
        .from(flights)
        .where(eq(flights.id, booking.outboundFlightId))
        .limit(1);
      if (!flight) throw new Error(`Outbound flight for booking ${id} is missing`);
      const passengers = await tx
        .select()
        .from(bookingPassengers)
        .where(eq(bookingPassengers.bookingId, id));
      const paymentRows = await tx
        .select()
        .from(payments)
        .where(eq(payments.bookingId, id))
        .limit(1);
      const payment = paymentRows[0];
      if (!payment || !['SUCCEEDED', 'PARTIALLY_REFUNDED'].includes(payment.status)) {
        return { kind: 'conflict' as const };
      }

      const hoursBeforeDeparture =
        (flight.departureTime.getTime() - Date.now()) / (60 * 60 * 1000);
      const refundEstimate = calculateRefundAmount(Number(booking.totalAmount), hoursBeforeDeparture);
      let refundId: number | null = null;
      if (refundEstimate.refundAmount > 0) {
        const [refund] = await tx
          .insert(refunds)
          .values({
            bookingId: booking.id,
            userId: booking.userId,
            paymentId: payment.id,
            amount: refundEstimate.refundAmount.toFixed(2),
            reason,
            status: 'PENDING',
          })
          .returning({ id: refunds.id });
        refundId = refund?.id ?? null;
      }

      await tx
        .update(bookings)
        .set({ status: 'CANCELLED', updatedAt: new Date() })
        .where(eq(bookings.id, booking.id));
      await tx
        .update(tickets)
        .set({ status: 'CANCELLED' })
        .where(eq(tickets.bookingId, booking.id));

      const now = new Date();
      const outboundSeats = passengers
        .map((passenger) => passenger.outboundSeat)
        .filter((seat): seat is string => Boolean(seat));
      if (flight.departureTime > now && outboundSeats.length > 0) {
        await tx
          .update(flights)
          .set({
            availableSeats: sql`${flights.availableSeats} + ${outboundSeats.length}`,
            updatedAt: now,
          })
          .where(eq(flights.id, booking.outboundFlightId));
      }
      if (outboundSeats.length) {
        await tx
          .update(seatLocks)
          .set({ status: 'RELEASED', expiresAt: now })
          .where(
            and(
              eq(seatLocks.flightId, booking.outboundFlightId),
              inArray(seatLocks.seatNumber, outboundSeats)
            )
          );
      }
      if (booking.returnFlightId && passengers.length > 0) {
        const [returnFlight] = await tx
          .select({ departureTime: flights.departureTime })
          .from(flights)
          .where(eq(flights.id, booking.returnFlightId))
          .limit(1);
        const returnSeats = passengers
          .map((passenger) => passenger.returnSeat)
          .filter((seat): seat is string => Boolean(seat));
        if (returnFlight && returnFlight.departureTime > now && returnSeats.length) {
          await tx
            .update(flights)
            .set({
              availableSeats: sql`${flights.availableSeats} + ${returnSeats.length}`,
              updatedAt: now,
            })
            .where(eq(flights.id, booking.returnFlightId));
        }
        if (returnSeats.length) {
          await tx
            .update(seatLocks)
            .set({ status: 'RELEASED', expiresAt: now })
            .where(
              and(
                eq(seatLocks.flightId, booking.returnFlightId),
                inArray(seatLocks.seatNumber, returnSeats)
              )
            );
        }
      }

      await tx.insert(notifications).values({
        userId: booking.userId,
        title: refundId ? 'Booking cancelled — refund requested' : 'Booking cancelled',
        message: refundId
          ? `Booking ${booking.pnr} was cancelled. Your refund request is being reviewed.`
          : `Booking ${booking.pnr} was cancelled. This fare is not eligible for a refund.`,
        type: 'BOOKING',
        link: '/dashboard/passenger/history',
      });

      return {
        kind: 'ok' as const,
        pnr: booking.pnr,
        refundId,
        refundEstimate,
      };
    });

    if (result.kind === 'not_found') {
      return NextResponse.json({ error: 'Booking not found' }, { status: 404 });
    }
    if (result.kind === 'conflict') {
      return NextResponse.json({ error: 'This booking cannot be cancelled' }, { status: 409 });
    }
    return NextResponse.json({
      ok: true,
      pnr: result.pnr,
      refundId: result.refundId,
      refundEstimate: result.refundEstimate,
    });
  } catch (error) {
    console.error(`Could not cancel booking ${id}:`, error);
    return NextResponse.json({ error: 'Booking cancellation is temporarily unavailable.' }, { status: 503 });
  }
}
