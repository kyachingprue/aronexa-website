import { isFlightTicketData } from '@/lib/flight-ticket-types';
import { prisma } from '@/lib/prisma';

export async function GET() {
  const rows = await prisma.flightTicket.findMany({
    orderBy: { id: 'asc' },
  });

  if (!rows.every((ticket) => isFlightTicketData(ticket.data))) {
    return Response.json({ error: 'Stored flight ticket data is invalid.' }, { status: 500 });
  }

  return Response.json({
    tickets: rows.map(({ id, code, data }) => ({ id, code, data })),
  });
}
