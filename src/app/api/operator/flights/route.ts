import { eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '@/db/index.ts';
import { aircraft, airports, flights } from '@/db/schema.ts';
import { authenticateApiRequest, requireApiRole } from '@/lib/api-request-auth.ts';

const OPERATOR_ROLES = ['OPERATOR', 'ADMIN'] as const;
const PRICE_FIELDS = [
  'basePriceEconomy',
  'basePricePremium',
  'basePriceBusiness',
  'basePriceFirst',
] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export async function POST(request: Request) {
  const auth = await authenticateApiRequest(request);
  if (auth.response) return auth.response;
  const roleError = requireApiRole(auth.user, OPERATOR_ROLES);
  if (roleError) return roleError;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid flight details' }, { status: 400 });
  }
  if (
    !isRecord(body) ||
    typeof body.flightNumber !== 'string' ||
    !body.flightNumber.trim() ||
    body.flightNumber.trim().length > 20 ||
    !Number.isSafeInteger(body.airlineId) ||
    !Number.isSafeInteger(body.aircraftId) ||
    !Number.isSafeInteger(body.originAirportId) ||
    !Number.isSafeInteger(body.destinationAirportId) ||
    body.originAirportId === body.destinationAirportId ||
    typeof body.departureTime !== 'string' ||
    !Number.isFinite(Date.parse(body.departureTime)) ||
    !Number.isSafeInteger(body.durationMinutes) ||
    Number(body.durationMinutes) < 30 ||
    Number(body.durationMinutes) > 36 * 60 ||
    typeof body.terminal !== 'string' ||
    typeof body.gate !== 'string' ||
    typeof body.crewLead !== 'string' ||
    PRICE_FIELDS.some((field) => typeof body[field] !== 'number' || !Number.isFinite(body[field]) || Number(body[field]) <= 0)
  ) {
    return NextResponse.json({ error: 'Invalid flight details' }, { status: 400 });
  }

  try {
    const [plane, origin, destination] = await Promise.all([
      db.select().from(aircraft).where(eq(aircraft.id, Number(body.aircraftId))).limit(1),
      db.select({ id: airports.id }).from(airports).where(eq(airports.id, Number(body.originAirportId))).limit(1),
      db.select({ id: airports.id }).from(airports).where(eq(airports.id, Number(body.destinationAirportId))).limit(1),
    ]);
    if (!plane[0] || !origin[0] || !destination[0]) {
      return NextResponse.json({ error: 'Select an existing aircraft and airport pair.' }, { status: 400 });
    }

    const departureTime = new Date(body.departureTime);
    const durationMinutes = Number(body.durationMinutes);
    const arrivalTime = new Date(departureTime.getTime() + durationMinutes * 60_000);
    const [flight] = await db
      .insert(flights)
      .values({
        flightNumber: body.flightNumber.trim().toUpperCase(),
        airlineId: Number(body.airlineId),
        aircraftId: plane[0].id,
        originAirportId: origin[0].id,
        destinationAirportId: destination[0].id,
        departureTime,
        arrivalTime,
        durationMinutes,
        terminal: body.terminal.trim().slice(0, 20) || 'T1',
        gate: body.gate.trim().slice(0, 20) || 'A1',
        crewLead: body.crewLead.trim().slice(0, 120) || 'Unassigned',
        basePriceEconomy: Number(body.basePriceEconomy).toFixed(2),
        basePricePremium: Number(body.basePricePremium).toFixed(2),
        basePriceBusiness: Number(body.basePriceBusiness).toFixed(2),
        basePriceFirst: Number(body.basePriceFirst).toFixed(2),
        availableSeats: plane[0].totalSeats,
      })
      .returning();

    return NextResponse.json({ flight }, { status: 201 });
  } catch (error) {
    console.error('Could not create operator flight:', error);
    return NextResponse.json({ error: 'Flight could not be scheduled.' }, { status: 503 });
  }
}
