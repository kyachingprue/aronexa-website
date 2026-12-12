import { and, eq, gt } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '@/db/index.ts';
import { coupons } from '@/db/schema.ts';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid coupon details' }, { status: 400 });
  }
  if (!isRecord(body) || typeof body.code !== 'string' || typeof body.subtotal !== 'number' ||
      !Number.isFinite(body.subtotal) || body.subtotal < 0) {
    return NextResponse.json({ error: 'Enter a valid coupon code and subtotal.' }, { status: 400 });
  }

  try {
    const [coupon] = await db
      .select()
      .from(coupons)
      .where(
        and(
          eq(coupons.code, body.code.trim().toUpperCase()),
          eq(coupons.isActive, true),
          gt(coupons.expiresAt, new Date())
        )
      )
      .limit(1);
    if (!coupon || coupon.usedCount >= coupon.maxUses) {
      return NextResponse.json({ error: 'Promo code is invalid or expired.' }, { status: 404 });
    }
    if (body.subtotal < Number(coupon.minSpend)) {
      return NextResponse.json({ error: 'Booking does not meet the promo code minimum spend.' }, { status: 400 });
    }

    const subtotal = body.subtotal;
    const discountValue = Number(coupon.discountValue);
    const discountAmount = Math.round(
      Math.min(subtotal, coupon.discountType === 'PERCENTAGE' ? subtotal * discountValue / 100 : discountValue) * 100
    ) / 100;
    return NextResponse.json({
      coupon: {
        ...coupon,
        discountValue,
        minSpend: Number(coupon.minSpend),
        discountAmount,
      },
    });
  } catch (error) {
    console.error('Could not validate coupon:', error);
    return NextResponse.json({ error: 'Coupon validation is temporarily unavailable.' }, { status: 503 });
  }
}
