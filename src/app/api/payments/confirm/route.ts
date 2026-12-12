import { and, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '@/db/index.ts';
import { bookings } from '@/db/schema.ts';
import { getBearerToken, readSessionCookie } from '@/lib/auth-api.ts';
import { resolveUserFromToken } from '@/lib/auth-server.ts';
import { finalizePaidCheckoutSession } from '@/lib/stripe-bookings.ts';
import { getStripeClient } from '@/lib/stripe-client.ts';

export async function GET(request: Request) {
  const token = getBearerToken(request) ?? readSessionCookie(request);
  if (!token) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  let user;
  try {
    user = await resolveUserFromToken(token);
  } catch (error) {
    console.error('Could not authenticate checkout confirmation:', error);
    return NextResponse.json({ error: 'Payment confirmation is temporarily unavailable.' }, { status: 503 });
  }
  if (!user) {
    return NextResponse.json({ error: 'Invalid or expired session' }, { status: 401 });
  }

  const sessionId = new URL(request.url).searchParams.get('session_id');
  if (!sessionId || !/^cs_(test|live)_/.test(sessionId)) {
    return NextResponse.json({ error: 'A valid checkout session ID is required' }, { status: 400 });
  }

  try {
    const session = await getStripeClient().checkout.sessions.retrieve(sessionId);
    const bookingId = Number(session.metadata?.bookingId);
    if (
      session.metadata?.userId !== String(user.id) ||
      !Number.isSafeInteger(bookingId) ||
      bookingId < 1
    ) {
      return NextResponse.json({ error: 'Checkout session not found' }, { status: 404 });
    }
    const [ownedBooking] = await db
      .select({ id: bookings.id })
      .from(bookings)
      .where(and(eq(bookings.id, bookingId), eq(bookings.userId, user.id)))
      .limit(1);
    if (!ownedBooking) {
      return NextResponse.json({ error: 'Checkout session not found' }, { status: 404 });
    }
    if (session.payment_status !== 'paid') {
      return NextResponse.json(
        { status: 'PENDING' },
        { headers: { 'Cache-Control': 'private, no-store' } }
      );
    }
    await finalizePaidCheckoutSession(session);

    const [booking] = await db
      .select({ pnr: bookings.pnr, paymentStatus: bookings.paymentStatus })
      .from(bookings)
      .where(and(eq(bookings.id, bookingId), eq(bookings.userId, user.id)))
      .limit(1);
    if (!booking || booking.paymentStatus !== 'PAID') {
      throw new Error('Paid checkout did not produce a confirmed booking');
    }

    return NextResponse.json(
      { status: 'PAID', pnr: booking.pnr },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch (error) {
    console.error('Could not confirm Stripe checkout:', error);
    return NextResponse.json({ error: 'Unable to confirm this payment' }, { status: 500 });
  }
}
