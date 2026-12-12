import { asc } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '@/db/index.ts';
import { airports } from '@/db/schema.ts';

export async function GET() {
  try {
    const rows = await db.select().from(airports).orderBy(asc(airports.code));
    return NextResponse.json({ airports: rows }, { headers: { 'Cache-Control': 'public, max-age=60' } });
  } catch (error) {
    console.error('Could not load airports:', error);
    return NextResponse.json({ error: 'Airports are temporarily unavailable.' }, { status: 503 });
  }
}
