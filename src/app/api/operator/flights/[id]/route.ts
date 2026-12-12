import { and, eq, or } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '@/db/index.ts';
import { bookings, flights, notifications } from '@/db/schema.ts';
import { authenticateApiRequest, requireApiRole } from '@/lib/api-request-auth.ts';

const OPERATOR_ROLES = ['OPERATOR', 'ADMIN'] as const;
const FLIGHT_STATUSES = ['SCHEDULED', 'BOARDING', 'DEPARTED', 'IN_AIR', 'LANDED', 'DELAYED', 'CANCELLED'];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await authenticateApiRequest(request);
  if (auth.response) return auth.response;
  const roleError = requireApiRole(auth.user, OPERATOR_ROLES);
  if (roleError) return roleError;

  const id = Number((await params).id);
  if (!Number.isSafeInteger(id) || id < 1) {
    return NextResponse.json({ error: 'A valid flight ID is required' }, { status: 400 });
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid flight update' }, { status: 400 });
  }
  if (
    !isRecord(body) ||
    (body.status === undefined && body.gate === undefined) ||
    (body.status !== undefined && (typeof body.status !== 'string' || !FLIGHT_STATUSES.includes(body.status))) ||
    (body.gate !== undefined && (typeof body.gate !== 'string' || body.gate.trim().length > 20))
  ) {
    return NextResponse.json({ error: 'Invalid flight update' }, { status: 400 });
  }

  try {
    const [current] = await db.select().from(flights).where(eq(flights.id, id)).limit(1);
    if (!current) return NextResponse.json({ error: 'Flight not found' }, { status: 404 });

    const patch: { status?: string; gate?: string; updatedAt: Date } = { updatedAt: new Date() };
    if (typeof body.status === 'string') patch.status = body.status;
    if (typeof body.gate === 'string') patch.gate = body.gate.trim();

    const [updated] = await db.transaction(async (tx) => {
      const [row] = await tx.update(flights).set(patch).where(eq(flights.id, id)).returning();
      const changedStatus = patch.status !== undefined && patch.status !== current.status;
      const changedGate = patch.gate !== undefined && patch.gate !== current.gate;
      if (row && (changedStatus || changedGate)) {
        const relatedBookings = await tx
          .select({ userId: bookings.userId })
          .from(bookings)
          .where(
            and(
              eq(bookings.status, 'CONFIRMED'),
              or(eq(bookings.outboundFlightId, id), eq(bookings.returnFlightId, id))
            )
          );
        const userIds = [...new Set(relatedBookings.map((booking) => booking.userId))];
        if (userIds.length) {
          const message = changedStatus
            ? `Flight ${current.flightNumber} is now ${patch.status}.`
            : `Flight ${current.flightNumber} gate is now ${patch.gate}.`;
          await tx.insert(notifications).values(
            userIds.map((userId) => ({
              userId,
              title: changedStatus ? 'Flight status updated' : 'Gate information updated',
              message,
              type: 'FLIGHT',
              link: '/dashboard/passenger/bookings',
            }))
          );
        }
      }
      return [row];
    });

    return NextResponse.json({ flight: updated });
  } catch (error) {
    console.error(`Could not update flight ${id}:`, error);
    return NextResponse.json({ error: 'Flight could not be updated.' }, { status: 503 });
  }
}
