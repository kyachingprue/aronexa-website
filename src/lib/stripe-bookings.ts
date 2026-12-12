import { and, eq, sql } from 'drizzle-orm';
import type Stripe from 'stripe';
import { db } from '../db/index.ts';
import {
  bookingPassengers,
  bookings,
  coupons,
  flights,
  payments,
  seatLocks,
  tickets,
  notifications,
  users,
  loyaltyTransactions,
  agentCommissions,
} from '../db/schema.ts';
import { generateTicketNumber } from './business-logic.ts';

function readPaymentMetadata(value: string | null): Record<string, string> {
  if (!value) return {};
  try {
    const parsed: unknown = JSON.parse(value);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return {};
    return Object.fromEntries(
      Object.entries(parsed).filter((entry): entry is [string, string] => typeof entry[1] === 'string')
    );
  } catch {
    return {};
  }
}

function getMinorUnitMultiplier(currency: string): number {
  return currency.toUpperCase() === 'JPY' ? 1 : 100;
}

export async function finalizePaidCheckoutSession(session: Stripe.Checkout.Session): Promise<void> {
  const bookingId = Number(session.metadata?.bookingId);
  if (!Number.isSafeInteger(bookingId) || bookingId < 1 || session.payment_status !== 'paid') {
    throw new Error('Stripe checkout session is not a valid paid booking session.');
  }

  await db.transaction(async (tx) => {
    const [booking] = await tx
      .select()
      .from(bookings)
      .where(eq(bookings.id, bookingId))
      .for('update')
      .limit(1);
    if (!booking) throw new Error(`Booking ${bookingId} was not found for the paid Stripe session.`);
    if (booking.paymentStatus === 'PAID') return;
    if (booking.paymentStatus !== 'PENDING') {
      throw new Error(`Booking ${bookingId} is not awaiting payment.`);
    }

    const [payment] = await tx
      .select()
      .from(payments)
      .where(eq(payments.bookingId, bookingId))
      .for('update')
      .limit(1);
    if (!payment || payment.status !== 'PENDING') {
      throw new Error(`Pending payment for booking ${bookingId} was not found.`);
    }

    const currency = payment.currency.toUpperCase();
    const expectedMinorAmount = Math.round(Number(payment.amount) * getMinorUnitMultiplier(currency));
    if (
      session.amount_total !== expectedMinorAmount ||
      session.currency?.toUpperCase() !== currency
    ) {
      throw new Error(`Stripe amount does not match pending booking ${bookingId}.`);
    }

    const [flight] = await tx
      .select()
      .from(flights)
      .where(eq(flights.id, booking.outboundFlightId))
      .limit(1);
    if (!flight) throw new Error(`Outbound flight for booking ${bookingId} was not found.`);

    const passengers = await tx
      .select()
      .from(bookingPassengers)
      .where(eq(bookingPassengers.bookingId, bookingId));
    if (passengers.length === 0 || passengers.some((passenger) => !passenger.outboundSeat)) {
      throw new Error(`Booking ${bookingId} does not have ticketable passengers and seats.`);
    }

    const issuedTickets = passengers.map((passenger) => {
      const ticketNumber = generateTicketNumber();
      return {
        ticketNumber,
        bookingId,
        passengerId: passenger.id,
        flightId: flight.id,
        seatNumber: passenger.outboundSeat!,
        cabinClass: booking.cabinClass,
        boardingGroup: ['BUSINESS', 'FIRST'].includes(booking.cabinClass)
          ? 'Priority Group 1'
          : 'Group 2',
        gate: flight.gate,
        qrPayload: JSON.stringify({
          pnr: booking.pnr,
          ticket: ticketNumber,
          flight: flight.flightNumber,
          seat: passenger.outboundSeat,
        }),
        status: 'ISSUED',
      };
    });

    await tx.insert(tickets).values(issuedTickets);
    await tx
      .update(bookings)
      .set({ status: 'CONFIRMED', paymentStatus: 'PAID', updatedAt: new Date() })
      .where(eq(bookings.id, bookingId));
    await tx.insert(notifications).values({
      userId: booking.userId,
      title: 'Payment confirmed',
      message: `Booking ${booking.pnr} is confirmed. Your ticket is ready.`,
      type: 'BOOKING',
      link: '/dashboard/passenger/bookings',
    });
    if (booking.loyaltyPointsEarned > 0) {
      await tx
        .update(users)
        .set({
          loyaltyPoints: sql`${users.loyaltyPoints} + ${booking.loyaltyPointsEarned}`,
          updatedAt: new Date(),
        })
        .where(eq(users.id, booking.userId));
      await tx.insert(loyaltyTransactions).values({
        userId: booking.userId,
        bookingId,
        points: booking.loyaltyPointsEarned,
        type: 'EARNED',
        description: `Points earned for booking ${booking.pnr}`,
      });
    }
    if (booking.agentId !== null) {
      const [agent] = await tx
        .select({ commissionRate: users.commissionRate })
        .from(users)
        .where(eq(users.id, booking.agentId))
        .limit(1);
      const rate = Number(agent?.commissionRate ?? '5.00');
      const total = Number(booking.totalAmount);
      await tx.insert(agentCommissions).values({
        agentId: booking.agentId,
        bookingId,
        bookingTotal: booking.totalAmount,
        commissionRate: rate.toFixed(2),
        commissionAmount: (total * rate / 100).toFixed(2),
      });
    }

    const paymentIntentId =
      typeof session.payment_intent === 'string'
        ? session.payment_intent
        : session.payment_intent?.id ?? session.id;
    const metadata = readPaymentMetadata(payment.metadataJson);
    await tx
      .update(payments)
      .set({
        providerIntentId: paymentIntentId,
        status: 'SUCCEEDED',
        metadataJson: JSON.stringify({
          ...metadata,
          checkoutSessionId: session.id,
          paymentIntentId,
        }),
        updatedAt: new Date(),
      })
      .where(eq(payments.id, payment.id));

    if (metadata.seatSessionId) {
      await tx
        .update(seatLocks)
        .set({ status: 'RESERVED', expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000) })
        .where(
          and(
            eq(seatLocks.flightId, flight.id),
            eq(seatLocks.sessionId, metadata.seatSessionId)
          )
        );
    }

    await tx
      .update(flights)
      .set({
        availableSeats: sql`greatest(${flights.availableSeats} - ${passengers.length}, 0)`,
        updatedAt: new Date(),
      })
      .where(eq(flights.id, flight.id));

    if (booking.promoCode) {
      await tx
        .update(coupons)
        .set({ usedCount: sql`${coupons.usedCount} + 1` })
        .where(eq(coupons.code, booking.promoCode));
    }
  });
}

export async function cancelUnpaidCheckoutSession(
  session: Stripe.Checkout.Session
): Promise<void> {
  const bookingId = Number(session.metadata?.bookingId);
  if (!Number.isSafeInteger(bookingId) || bookingId < 1) {
    throw new Error('Stripe checkout session has no valid booking reference.');
  }

  await db.transaction(async (tx) => {
    const [booking] = await tx
      .select()
      .from(bookings)
      .where(eq(bookings.id, bookingId))
      .for('update')
      .limit(1);
    if (!booking || booking.paymentStatus !== 'PENDING') return;

    const [payment] = await tx
      .select()
      .from(payments)
      .where(eq(payments.bookingId, bookingId))
      .for('update')
      .limit(1);
    if (!payment || payment.status !== 'PENDING') return;

    const metadata = readPaymentMetadata(payment.metadataJson);
    await tx
      .update(bookings)
      .set({ status: 'CANCELLED', paymentStatus: 'FAILED', updatedAt: new Date() })
      .where(eq(bookings.id, bookingId));
    await tx
      .update(payments)
      .set({ status: 'FAILED', updatedAt: new Date() })
      .where(eq(payments.id, payment.id));

    if (metadata.seatSessionId) {
      await tx
        .update(seatLocks)
        .set({ status: 'RELEASED' })
        .where(eq(seatLocks.sessionId, metadata.seatSessionId));
    }
  });
}
