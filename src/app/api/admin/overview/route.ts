import { count, desc, eq, inArray, sum } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '@/db/index.ts';
import {
  airlines,
  airports,
  auditLogs,
  bookings,
  flights,
  platformSettings,
  refunds,
  supportTickets,
  users,
} from '@/db/schema.ts';
import { authenticateApiRequest, requireApiRole } from '@/lib/api-request-auth.ts';

const ADMIN_ROLES = ['ADMIN'] as const;

export async function GET(request: Request) {
  const auth = await authenticateApiRequest(request);
  if (auth.response) return auth.response;
  const roleError = requireApiRole(auth.user, ADMIN_ROLES);
  if (roleError) return roleError;

  try {
    const [
      userRows,
      bookingRows,
      refundRows,
      supportRows,
      auditRows,
      settingRows,
      airlineRows,
      airportRows,
    ] = await Promise.all([
      db
        .select({
          id: users.id,
          name: users.name,
          email: users.email,
          role: users.role,
          isActive: users.isActive,
          loyaltyTier: users.loyaltyTier,
          createdAt: users.createdAt,
        })
        .from(users)
        .orderBy(desc(users.createdAt))
        .limit(200),
      db.select().from(bookings).orderBy(desc(bookings.createdAt)).limit(200),
      db
        .select({ refund: refunds, booking: bookings })
        .from(refunds)
        .innerJoin(bookings, eq(refunds.bookingId, bookings.id))
        .orderBy(desc(refunds.createdAt))
        .limit(200),
      db
        .select({ ticket: supportTickets, owner: users })
        .from(supportTickets)
        .innerJoin(users, eq(supportTickets.userId, users.id))
        .orderBy(desc(supportTickets.updatedAt))
        .limit(200),
      db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(100),
      db.select().from(platformSettings),
      db.select({ id: airlines.id }).from(airlines),
      db.select().from(airports),
    ]);
    const flightIds = [...new Set(bookingRows.map((booking) => booking.outboundFlightId))];
    const flightRows = flightIds.length
      ? await db.select().from(flights).where(inArray(flights.id, flightIds))
      : [];
    const flightById = new Map(flightRows.map((flight) => [flight.id, flight]));
    const airportById = new Map(airportRows.map((airport) => [airport.id, airport]));
    const [[bookingCount], [revenue], [userCount], [pendingRefundCount]] = await Promise.all([
      db.select({ value: count() }).from(bookings),
      db.select({ value: sum(bookings.totalAmount) }).from(bookings).where(eq(bookings.paymentStatus, 'PAID')),
      db.select({ value: count() }).from(users),
      db.select({ value: count() }).from(refunds).where(eq(refunds.status, 'PENDING')),
    ]);

    return NextResponse.json({
      metrics: {
        totalRevenue: Number(revenue.value ?? 0),
        totalBookings: bookingCount.value,
        totalUsers: userCount.value,
        totalAirlines: airlineRows.length,
        totalAirports: airportRows.length,
        pendingRefunds: pendingRefundCount.value,
      },
      users: userRows,
      bookings: bookingRows.map((booking) => ({
        ...booking,
        route: (() => {
          const flight = flightById.get(booking.outboundFlightId);
          const origin = flight ? airportById.get(flight.originAirportId) : null;
          const destination = flight ? airportById.get(flight.destinationAirportId) : null;
          return origin && destination ? `${origin.code} → ${destination.code}` : null;
        })(),
      })),
      refunds: refundRows.map(({ refund, booking }) => ({ ...refund, pnr: booking.pnr })),
      supportTickets: supportRows.map(({ ticket, owner }) => ({
        ...ticket,
        passengerName: owner.name,
        passengerEmail: owner.email,
      })),
      auditLogs: auditRows,
      settings: settingRows,
    }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('Could not load admin overview:', error);
    return NextResponse.json({ error: 'Admin overview is temporarily unavailable.' }, { status: 503 });
  }
}
