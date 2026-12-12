import { and, asc, eq, gt } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '@/db/index.ts';
import { coupons } from '@/db/schema.ts';

export async function GET() {
  try {
    const rows = await db
      .select()
      .from(coupons)
      .where(and(eq(coupons.isActive, true), gt(coupons.expiresAt, new Date())))
      .orderBy(asc(coupons.expiresAt))
      .limit(100);
    return NextResponse.json({ coupons: rows }, { headers: { 'Cache-Control': 'public, max-age=30' } });
  } catch (error) {
    console.error('Could not load coupons:', error);
    return NextResponse.json({ error: 'Offers are temporarily unavailable.' }, { status: 503 });
  }
}
