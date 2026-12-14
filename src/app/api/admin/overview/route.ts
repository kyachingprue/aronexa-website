import { count, desc, eq, sum } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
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
const originAirports = alias(airports, 'origin_airport');
const destinationAirports = alias(airports, 'destination_airport');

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
      [bookingCount],
      [revenue],
      [userCount],
      [pendingRefundCount],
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
      db
        .select({
          booking: bookings,
          originCode: originAirports.code,
          destinationCode: destinationAirports.code,
        })
        .from(bookings)
        .leftJoin(flights, eq(bookings.outboundFlightId, flights.id))
        .leftJoin(originAirports, eq(flights.originAirportId, originAirports.id))
        .leftJoin(destinationAirports, eq(flights.destinationAirportId, destinationAirports.id))
        .orderBy(desc(bookings.createdAt))
        .limit(200),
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
      bookings: bookingRows.map(({ booking, originCode, destinationCode }) => ({
        ...booking,
        route: originCode && destinationCode ? `${originCode} → ${destinationCode}` : null,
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
