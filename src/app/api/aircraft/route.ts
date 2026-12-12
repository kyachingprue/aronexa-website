import { asc } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '@/db/index.ts';
import { aircraft } from '@/db/schema.ts';

export async function GET() {
  try {
    const rows = await db.select().from(aircraft).orderBy(asc(aircraft.registration));
    return NextResponse.json({ aircraft: rows }, { headers: { 'Cache-Control': 'public, max-age=60' } });
  } catch (error) {
    console.error('Could not load aircraft:', error);
    return NextResponse.json({ error: 'Aircraft are temporarily unavailable.' }, { status: 503 });
  }
}
