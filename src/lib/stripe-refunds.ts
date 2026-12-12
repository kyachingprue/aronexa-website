import { and, eq, inArray } from 'drizzle-orm';
import type Stripe from 'stripe';
import { db } from '../db/index.ts';
import { bookings, notifications, payments, refunds } from '../db/schema.ts';

export async function syncStripeRefund(refundId: number, stripeRefund: Stripe.Refund): Promise<void> {
  if (stripeRefund.status === 'succeeded') {
    await db.transaction(async (tx) => {
      const [refund] = await tx
        .select()
        .from(refunds)
        .where(eq(refunds.id, refundId))
        .for('update')
        .limit(1);
      if (!refund || refund.status !== 'PROCESSING') return;

      const [payment] = await tx
        .select()
        .from(payments)
        .where(eq(payments.id, refund.paymentId ?? -1))
        .for('update')
        .limit(1);
      if (!payment) throw new Error(`Payment for refund ${refundId} was not found`);

      const priorRefunds = await tx
        .select({ amount: refunds.amount })
        .from(refunds)
        .where(
          and(
            eq(refunds.paymentId, payment.id),
            inArray(refunds.status, ['APPROVED', 'PROCESSED'])
          )
        );
      const refundedTotal =
        priorRefunds.reduce((sum, item) => sum + Number(item.amount), 0) + Number(refund.amount);
      const fullyRefunded = refundedTotal >= Number(payment.amount) - 0.01;

      await tx
        .update(refunds)
        .set({ status: 'APPROVED', updatedAt: new Date() })
        .where(eq(refunds.id, refundId));
      await tx
        .update(payments)
        .set({
          status: fullyRefunded ? 'REFUNDED' : 'PARTIALLY_REFUNDED',
          updatedAt: new Date(),
        })
        .where(eq(payments.id, payment.id));
      if (fullyRefunded) {
        await tx
          .update(bookings)
          .set({ status: 'REFUNDED', paymentStatus: 'REFUNDED', updatedAt: new Date() })
          .where(eq(bookings.id, refund.bookingId));
      }
      await tx.insert(notifications).values({
        userId: refund.userId,
        title: 'Refund approved',
        message: `Your refund of ${refund.amount} ${payment.currency.toUpperCase()} for booking ${refund.bookingId} has been approved.`,
        type: 'REFUND',
        link: '/dashboard/passenger/support',
      });
    });
    return;
  }

  if (stripeRefund.status === 'failed' || stripeRefund.status === 'canceled') {
    await db.transaction(async (tx) => {
      const [refund] = await tx
        .select()
        .from(refunds)
        .where(eq(refunds.id, refundId))
        .for('update')
        .limit(1);
      if (!refund || refund.status !== 'PROCESSING') return;

      await tx
        .update(refunds)
        .set({
          status: 'PENDING',
          reviewNotes: stripeRefund.failure_reason ?? 'Stripe did not complete the refund.',
          updatedAt: new Date(),
        })
        .where(eq(refunds.id, refundId));
      await tx.insert(notifications).values({
        userId: refund.userId,
        title: 'Refund needs review',
        message: `Stripe could not complete the refund for booking ${refund.bookingId}.`,
        type: 'REFUND',
        link: '/dashboard/passenger/support',
      });
    });
  }
}
