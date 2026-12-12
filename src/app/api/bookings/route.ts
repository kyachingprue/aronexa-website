import { desc, eq, inArray, or } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '@/db/index.ts';
import {
  airlines,
  airports,
  bookingPassengers,
  bookings,
  flights,
  tickets,
} from '@/db/schema.ts';
import { getBearerToken, readSessionCookie } from '@/lib/auth-api.ts';
import { resolveUserFromToken } from '@/lib/auth-server.ts';

export async function GET(request: Request) {
  const token = getBearerToken(request) ?? readSessionCookie(request);
  if (!token) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  let user;
  try {
    user = await resolveUserFromToken(token);
  } catch (error) {
    console.error('Could not authenticate booking history request:', error);
    return NextResponse.json({ error: 'Booking history is temporarily unavailable.' }, { status: 503 });
  }
  if (!user) {
    return NextResponse.json({ error: 'Invalid or expired session' }, { status: 401 });
  }

  try {
    const bookingQuery = db.select().from(bookings);
    const bookingRows =
      user.role === 'ADMIN'
        ? await bookingQuery.orderBy(desc(bookings.createdAt)).limit(100)
        : user.role === 'AGENT'
          ? await bookingQuery
              .where(or(eq(bookings.userId, user.id), eq(bookings.agentId, user.id)))
              .orderBy(desc(bookings.createdAt))
              .limit(100)
          : await bookingQuery
              .where(eq(bookings.userId, user.id))
              .orderBy(desc(bookings.createdAt))
              .limit(100);

    if (bookingRows.length === 0) {
      return NextResponse.json({ bookings: [] });
    }

    const bookingIds = bookingRows.map((booking) => booking.id);
    const flightIds = [
      ...new Set(
        bookingRows.flatMap((booking) =>
          booking.returnFlightId
            ? [booking.outboundFlightId, booking.returnFlightId]
            : [booking.outboundFlightId]
        )
      ),
    ];
    const [passengerRows, ticketRows, flightRows] = await Promise.all([
      db.select().from(bookingPassengers).where(inArray(bookingPassengers.bookingId, bookingIds)),
      db.select().from(tickets).where(inArray(tickets.bookingId, bookingIds)),
      db.select().from(flights).where(inArray(flights.id, flightIds)),
    ]);

    const airlineIds = [...new Set(flightRows.map((flight) => flight.airlineId))];
    const airportIds = [
      ...new Set(
        flightRows.flatMap((flight) => [flight.originAirportId, flight.destinationAirportId])
      ),
    ];
    const [airlineRows, airportRows] = await Promise.all([
      airlineIds.length ? db.select().from(airlines).where(inArray(airlines.id, airlineIds)) : [],
      airportIds.length ? db.select().from(airports).where(inArray(airports.id, airportIds)) : [],
    ]);

    const flightById = new Map(flightRows.map((flight) => [flight.id, flight]));
    const airlineById = new Map(airlineRows.map((airline) => [airline.id, airline]));
    const airportById = new Map(airportRows.map((airport) => [airport.id, airport]));
    const passengersByBooking = new Map<number, typeof passengerRows>();
    const ticketsByBooking = new Map<number, typeof ticketRows>();

    for (const passenger of passengerRows) {
      const current = passengersByBooking.get(passenger.bookingId) ?? [];
      current.push(passenger);
      passengersByBooking.set(passenger.bookingId, current);
    }
    for (const ticket of ticketRows) {
      const current = ticketsByBooking.get(ticket.bookingId) ?? [];
      current.push(ticket);
      ticketsByBooking.set(ticket.bookingId, current);
    }

    const withFlightDetails = (flightId: number | null) => {
      if (flightId === null) return null;
      const flight = flightById.get(flightId);
      if (!flight) return null;
      return {
        ...flight,
        airline: airlineById.get(flight.airlineId) ?? null,
        origin: airportById.get(flight.originAirportId) ?? null,
        destination: airportById.get(flight.destinationAirportId) ?? null,
      };
    };

    return NextResponse.json({
      bookings: bookingRows.map((booking) => ({
        ...booking,
        outboundFlight: withFlightDetails(booking.outboundFlightId),
        returnFlight: withFlightDetails(booking.returnFlightId),
        passengers: passengersByBooking.get(booking.id) ?? [],
        tickets: ticketsByBooking.get(booking.id) ?? [],
      })),
    });
  } catch (error) {
    console.error('Could not load booking history:', error);
    return NextResponse.json({ error: 'Booking history is temporarily unavailable.' }, { status: 503 });
  }
}
