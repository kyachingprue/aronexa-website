import { asc, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '@/db/index.ts';
import { airlines } from '@/db/schema.ts';

export async function GET() {
  try {
    const rows = await db
      .select()
      .from(airlines)
      .where(eq(airlines.isActive, true))
      .orderBy(asc(airlines.name));
    return NextResponse.json({ airlines: rows }, { headers: { 'Cache-Control': 'public, max-age=60' } });
  } catch (error) {
    console.error('Could not load airlines:', error);
    return NextResponse.json({ error: 'Airlines are temporarily unavailable.' }, { status: 503 });
  }
}
