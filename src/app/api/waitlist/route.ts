import { and, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '@/db/index.ts';
import { flights, waitlistEntries } from '@/db/schema.ts';
import { authenticateApiRequest } from '@/lib/api-request-auth.ts';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export async function POST(request: Request) {
  const auth = await authenticateApiRequest(request);
  if (auth.response) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid waitlist details' }, { status: 400 });
  }
  if (
    !isRecord(body) ||
    !Number.isSafeInteger(body.flightId) ||
    !Number.isInteger(body.passengerCount) ||
    Number(body.passengerCount) < 1 ||
    Number(body.passengerCount) > 9 ||
    typeof body.cabinClass !== 'string' ||
    !['ECONOMY', 'PREMIUM_ECONOMY', 'BUSINESS', 'FIRST'].includes(body.cabinClass)
  ) {
    return NextResponse.json({ error: 'Invalid waitlist details' }, { status: 400 });
  }

  try {
    const flightId = Number(body.flightId);
    const [flight] = await db.select({ id: flights.id }).from(flights).where(eq(flights.id, flightId)).limit(1);
    if (!flight) return NextResponse.json({ error: 'Flight not found' }, { status: 404 });

    const [existing] = await db
      .select({ id: waitlistEntries.id })
      .from(waitlistEntries)
      .where(
        and(
          eq(waitlistEntries.flightId, flightId),
          eq(waitlistEntries.userId, auth.user.id),
          eq(waitlistEntries.status, 'WAITING')
        )
      )
      .limit(1);
    if (existing) return NextResponse.json({ ok: true, waitlistId: existing.id });

    const [entry] = await db
      .insert(waitlistEntries)
      .values({
        flightId,
        userId: auth.user.id,
        cabinClass: body.cabinClass,
        passengerCount: Number(body.passengerCount),
      })
      .returning({ id: waitlistEntries.id });
    return NextResponse.json({ ok: true, waitlistId: entry.id }, { status: 201 });
  } catch (error) {
    console.error('Could not join flight waitlist:', error);
    return NextResponse.json({ error: 'Could not join the flight waitlist.' }, { status: 503 });
  }
}
