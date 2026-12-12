import { and, eq, inArray } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '@/db/index.ts';
import { flights, seatLocks } from '@/db/schema.ts';
import { resolveUserFromToken } from '@/lib/auth-server.ts';
import { generateSeatMapForFlight } from '@/lib/business-logic.ts';

type RouteContext = {
  params: Promise<{ id: string }>;
};

function isLockRequest(value: unknown): value is { seatNumbers: string[]; sessionId: string } {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const input = value as Record<string, unknown>;
  return (
    Array.isArray(input.seatNumbers) &&
    input.seatNumbers.length > 0 &&
    input.seatNumbers.length <= 9 &&
    input.seatNumbers.every((seat) => typeof seat === 'string' && /^[1-9]\d{0,2}[A-Z]$/.test(seat)) &&
    new Set(input.seatNumbers).size === input.seatNumbers.length &&
    typeof input.sessionId === 'string' &&
    /^[A-Za-z0-9_-]{8,128}$/.test(input.sessionId)
  );
}

export async function POST(request: Request, { params }: RouteContext) {
  const { id } = await params;
  const flightId = Number(id);
  if (!Number.isSafeInteger(flightId) || flightId < 1) {
    return NextResponse.json({ error: 'Invalid flight ID' }, { status: 400 });
  }

  const authorization = request.headers.get('authorization');
  const token = authorization?.startsWith('Bearer ')
    ? authorization.slice('Bearer '.length).trim()
    : '';
  if (!token) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  let user;
  try {
    user = await resolveUserFromToken(token);
  } catch (error) {
    console.error('Could not authenticate seat reservation:', error);
    return NextResponse.json({ error: 'Authentication is temporarily unavailable.' }, { status: 503 });
  }
  if (!user) {
    return NextResponse.json({ error: 'Invalid or expired session' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid seat reservation details' }, { status: 400 });
  }
  if (!isLockRequest(body)) {
    return NextResponse.json({ error: 'Invalid seat reservation details' }, { status: 400 });
  }

  const seatNumbers = body.seatNumbers;
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 10 * 60 * 1000);

  try {
    const result = await db.transaction(async (tx) => {
      const [flight] = await tx
        .select()
        .from(flights)
        .where(eq(flights.id, flightId))
        .for('update')
        .limit(1);
      if (!flight) {
        return { status: 404, body: { error: 'Flight not found' } };
      }
      if (flight.status === 'CANCELLED') {
        return { status: 409, body: { error: 'This flight is no longer available' } };
      }

      const existingLocks = await tx
        .select()
        .from(seatLocks)
        .where(and(eq(seatLocks.flightId, flightId), inArray(seatLocks.seatNumber, seatNumbers)));
      const lockBySeat = new Map(existingLocks.map((lock) => [lock.seatNumber, lock]));
      const seatMap = new Map(
        generateSeatMapForFlight(existingLocks).map((seat) => [seat.seatNumber, seat])
      );

      for (const seatNumber of seatNumbers) {
        const seat = seatMap.get(seatNumber);
        const existingLock = lockBySeat.get(seatNumber);
        const ownedActiveLock =
          existingLock?.status === 'LOCKED' &&
          existingLock.expiresAt > now &&
          existingLock.sessionId === body.sessionId &&
          existingLock.userId === user.id;
        if (
          !seat ||
          seat.status === 'UNAVAILABLE' ||
          (seat.status !== 'AVAILABLE' && !ownedActiveLock)
        ) {
          return {
            status: 409,
            body: { error: `Seat ${seatNumber} is no longer available. Please choose another seat.` },
          };
        }
      }

      for (const seatNumber of seatNumbers) {
        const seat = seatMap.get(seatNumber)!;
        const existingLock = lockBySeat.get(seatNumber);
        const values = {
          cabinClass: seat.cabinClass,
          userId: user.id,
          sessionId: body.sessionId,
          price: seat.price.toFixed(2),
          status: 'LOCKED',
          expiresAt,
        };

        if (existingLock) {
          await tx.update(seatLocks).set(values).where(eq(seatLocks.id, existingLock.id));
        } else {
          await tx.insert(seatLocks).values({
            flightId,
            seatNumber,
            ...values,
          });
        }
      }

      const updatedLocks = await tx.select().from(seatLocks).where(eq(seatLocks.flightId, flightId));
      return {
        status: 200,
        body: {
          flightId,
          expiresAt: expiresAt.toISOString(),
          seats: generateSeatMapForFlight(updatedLocks),
        },
      };
    });

    return NextResponse.json(result.body, { status: result.status });
  } catch (error) {
    console.error('Could not reserve flight seats:', error);
    return NextResponse.json({ error: 'Seat reservation is temporarily unavailable.' }, { status: 503 });
  }
}
