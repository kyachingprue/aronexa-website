import { eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '@/db/index.ts';
import { flights, seatLocks } from '@/db/schema.ts';
import { generateSeatMapForFlight } from '@/lib/business-logic.ts';

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(_request: Request, { params }: RouteContext) {
  const { id } = await params;
  const flightId = Number(id);
  if (!Number.isSafeInteger(flightId) || flightId < 1) {
    return NextResponse.json({ error: 'Invalid flight ID' }, { status: 400 });
  }

  try {
    const [flight] = await db.select({ id: flights.id }).from(flights).where(eq(flights.id, flightId)).limit(1);
    if (!flight) {
      return NextResponse.json({ error: 'Flight not found' }, { status: 404 });
    }

    const locks = await db.select().from(seatLocks).where(eq(seatLocks.flightId, flightId));
    return NextResponse.json({
      flightId,
      seats: generateSeatMapForFlight(locks),
    });
  } catch (error) {
    console.error('Could not load flight seat map:', error);
    return NextResponse.json({ error: 'Flight seat availability is temporarily unavailable.' }, { status: 503 });
  }
}
