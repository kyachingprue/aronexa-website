import { asc } from 'drizzle-orm';
import { isFlightTicketData } from '@/lib/flight-ticket-types';
import { db } from '@/db/index.ts';
import { flightTickets } from '@/db/schema.ts';

export async function GET() {
  const rows = await db
    .select({
      id: flightTickets.id,
      code: flightTickets.code,
      data: flightTickets.data,
    })
    .from(flightTickets)
    .orderBy(asc(flightTickets.id));

  if (!rows.every((ticket) => isFlightTicketData(ticket.data))) {
    return Response.json({ error: 'Stored flight ticket data is invalid.' }, { status: 500 });
  }

  return Response.json({
    tickets: rows.map(({ id, code, data }) => ({ id, code, data })),
  }, {
    headers: { 'Cache-Control': 'public, max-age=30, stale-while-revalidate=60' },
  });
}
