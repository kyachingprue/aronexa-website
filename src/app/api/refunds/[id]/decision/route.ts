import { and, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '@/db/index.ts';
import { notifications, payments, refunds } from '@/db/schema.ts';
import { authenticateApiRequest, requireApiRole } from '@/lib/api-request-auth.ts';
import { getStripeClient } from '@/lib/stripe-client.ts';
import { syncStripeRefund } from '@/lib/stripe-refunds.ts';

const REVIEW_ROLES = ['SUPPORT', 'ADMIN'] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function toMinorUnits(amount: number, currency: string): number {
  return Math.round(amount * (currency.toUpperCase() === 'JPY' ? 1 : 100));
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await authenticateApiRequest(request);
  if (auth.response) return auth.response;
  const roleError = requireApiRole(auth.user, REVIEW_ROLES);
  if (roleError) return roleError;

  const id = Number((await params).id);
  if (!Number.isSafeInteger(id) || id < 1) {
    return NextResponse.json({ error: 'A valid refund ID is required' }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid refund decision' }, { status: 400 });
  }
  if (
    !isRecord(body) ||
    (body.decision !== 'APPROVED' && body.decision !== 'REJECTED') ||
    (body.reviewNotes !== undefined && typeof body.reviewNotes !== 'string')
  ) {
    return NextResponse.json({ error: 'Invalid refund decision' }, { status: 400 });
  }
  const reviewNotes = typeof body.reviewNotes === 'string' ? body.reviewNotes.trim().slice(0, 2000) : null;

  try {
    const [refund] = await db.select().from(refunds).where(eq(refunds.id, id)).limit(1);
    if (!refund) return NextResponse.json({ error: 'Refund not found' }, { status: 404 });
    if (refund.status !== 'PENDING' && !(refund.status === 'PROCESSING' && body.decision === 'APPROVED')) {
      return NextResponse.json({ error: 'This refund has already been reviewed' }, { status: 409 });
    }

    if (body.decision === 'REJECTED') {
      const updated = await db.transaction(async (tx) => {
        const [row] = await tx
          .update(refunds)
          .set({
            status: 'REJECTED',
            reviewedById: auth.user.id,
            reviewNotes,
            updatedAt: new Date(),
          })
          .where(and(eq(refunds.id, id), eq(refunds.status, 'PENDING')))
          .returning({ id: refunds.id });
        if (!row) return null;
        await tx.insert(notifications).values({
          userId: refund.userId,
          title: 'Refund request declined',
          message: `Your refund request for booking ${refund.bookingId} was declined.`,
          type: 'REFUND',
          link: '/dashboard/passenger/support',
        });
        return row;
      });
      if (!updated) return NextResponse.json({ error: 'This refund has already been reviewed' }, { status: 409 });
      return NextResponse.json({ ok: true, status: 'REJECTED' });
    }

    const [payment] = await db.select().from(payments).where(eq(payments.id, refund.paymentId ?? -1)).limit(1);
    if (!payment || !['SUCCEEDED', 'PARTIALLY_REFUNDED'].includes(payment.status)) {
      return NextResponse.json({ error: 'A refundable payment could not be found' }, { status: 409 });
    }

    if (refund.status === 'PENDING') {
      const [claimed] = await db
        .update(refunds)
        .set({
          status: 'PROCESSING',
          reviewedById: auth.user.id,
          reviewNotes,
          updatedAt: new Date(),
        })
        .where(and(eq(refunds.id, id), eq(refunds.status, 'PENDING')))
        .returning({ id: refunds.id });
      if (!claimed) return NextResponse.json({ error: 'This refund has already been reviewed' }, { status: 409 });
    }

    const minorAmount = toMinorUnits(Number(refund.amount), payment.currency);
    if (minorAmount < 1) {
      return NextResponse.json({ error: 'Refund amount is invalid' }, { status: 400 });
    }

    let stripeRefund;
    try {
      stripeRefund = await getStripeClient().refunds.create(
        {
          payment_intent: payment.providerIntentId,
          amount: minorAmount,
          metadata: { aeronexaRefundId: String(refund.id) },
        },
        { idempotencyKey: `aeronexa-refund-${refund.id}` }
      );
    } catch (error) {
      console.error(`Stripe refund failed for refund ${refund.id}:`, error);
      return NextResponse.json({ error: 'Stripe could not process this refund. Retry the approval.' }, { status: 502 });
    }
    await syncStripeRefund(refund.id, stripeRefund);
    if (stripeRefund.status === 'pending') {
      return NextResponse.json(
        { ok: true, status: 'PROCESSING', stripeRefundId: stripeRefund.id },
        { status: 202 }
      );
    }
    if (stripeRefund.status !== 'succeeded') {
      return NextResponse.json({ error: 'Stripe could not complete the refund. It is back in the review queue.' }, { status: 502 });
    }

    return NextResponse.json({ ok: true, status: 'APPROVED', stripeRefundId: stripeRefund.id });
  } catch (error) {
    console.error(`Could not process refund decision ${id}:`, error);
    return NextResponse.json({ error: 'Refund decision could not be saved.' }, { status: 503 });
  }
}
