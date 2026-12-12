import { desc, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '@/db/index.ts';
import { airlines, reviews } from '@/db/schema.ts';

export async function GET() {
  try {
    const rows = await db
      .select({ review: reviews, airline: airlines })
      .from(reviews)
      .innerJoin(airlines, eq(reviews.airlineId, airlines.id))
      .orderBy(desc(reviews.createdAt))
      .limit(100);
    return NextResponse.json(
      { reviews: rows.map(({ review, airline }) => ({ ...review, airline })) },
      { headers: { 'Cache-Control': 'public, max-age=60' } }
    );
  } catch (error) {
    console.error('Could not load reviews:', error);
    return NextResponse.json({ error: 'Reviews are temporarily unavailable.' }, { status: 503 });
  }
}
