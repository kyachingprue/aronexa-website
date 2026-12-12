import type Stripe from 'stripe';
import { syncStripeRefund } from '@/lib/stripe-refunds.ts';
import { NextResponse } from 'next/server';
import { cancelUnpaidCheckoutSession, finalizePaidCheckoutSession } from '@/lib/stripe-bookings.ts';
import { getStripeClient } from '@/lib/stripe-client.ts';

export async function POST(request: Request) {
  const signingSecret = process.env.STRIPE_WEBHOOK_SECRET;
  const signature = request.headers.get('stripe-signature');
  if (!signingSecret || !signature) {
    return NextResponse.json({ error: 'Stripe webhook is not configured' }, { status: 503 });
  }

  let event: Stripe.Event;
  try {
    const rawBody = await request.text();
    event = getStripeClient().webhooks.constructEvent(rawBody, signature, signingSecret);
  } catch (error) {
    console.error('Stripe webhook signature verification failed:', error);
    return NextResponse.json({ error: 'Invalid Stripe webhook signature' }, { status: 400 });
  }

  try {
    if (
      event.type === 'checkout.session.completed' ||
      event.type === 'checkout.session.async_payment_succeeded'
    ) {
      const session = event.data.object as Stripe.Checkout.Session;
      if (session.payment_status === 'paid') {
        await finalizePaidCheckoutSession(session);
      }
    } else if (
      event.type === 'checkout.session.expired' ||
      event.type === 'checkout.session.async_payment_failed'
    ) {
      await cancelUnpaidCheckoutSession(event.data.object as Stripe.Checkout.Session);
    } else if (event.type === 'refund.updated' || event.type === 'refund.failed') {
      const refund = event.data.object as Stripe.Refund;
      const refundId = Number(refund.metadata?.aeronexaRefundId);
      if (Number.isSafeInteger(refundId) && refundId > 0) {
        await syncStripeRefund(refundId, refund);
      }
    }
    return NextResponse.json({ received: true });
  } catch (error) {
    console.error(`Stripe webhook processing failed for event ${event.id}:`, error);
    return NextResponse.json({ error: 'Unable to process Stripe event' }, { status: 500 });
  }
}
