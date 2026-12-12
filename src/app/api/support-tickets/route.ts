import { randomBytes } from 'node:crypto';
import { and, desc, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '@/db/index.ts';
import { bookings, supportTickets, users } from '@/db/schema.ts';
import { authenticateApiRequest, requireApiRole } from '@/lib/api-request-auth.ts';

const STAFF_ROLES = ['SUPPORT', 'ADMIN'] as const;
const TICKET_ROLES = ['PASSENGER', 'AGENT', 'SUPPORT', 'ADMIN'] as const;
const TICKET_CATEGORIES = [
  'BOOKING',
  'PAYMENT',
  'FLIGHT',
  'FLIGHT_CHANGE',
  'REFUND',
  'BAGGAGE',
  'COMPLAINT',
  'SCHEDULE_CHANGE',
  'REFUND_INQUIRY',
  'BAGGAGE_CLAIM',
  'SPECIAL_ASSISTANCE',
  'OTHER',
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readMessages(value: string): Array<Record<string, unknown>> {
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) && parsed.every(isRecord) ? parsed : [];
  } catch {
    return [];
  }
}

export async function GET(request: Request) {
  const auth = await authenticateApiRequest(request);
  if (auth.response) return auth.response;
  const roleError = requireApiRole(auth.user, TICKET_ROLES);
  if (roleError) return roleError;

  try {
    const query = db
      .select({ ticket: supportTickets, owner: users, booking: bookings })
      .from(supportTickets)
      .innerJoin(users, eq(supportTickets.userId, users.id))
      .leftJoin(bookings, eq(supportTickets.bookingId, bookings.id))
      .orderBy(desc(supportTickets.updatedAt))
      .limit(100);
    const rows = STAFF_ROLES.includes(auth.user.role as (typeof STAFF_ROLES)[number])
      ? await query
      : await query.where(eq(supportTickets.userId, auth.user.id));

    return NextResponse.json({
      supportTickets: rows.map(({ ticket, owner, booking }) => ({
        ...ticket,
        messages: STAFF_ROLES.includes(auth.user.role as (typeof STAFF_ROLES)[number])
          ? readMessages(ticket.messagesJson)
          : readMessages(ticket.messagesJson).filter((message) => message.isInternal !== true),
        messagesJson: STAFF_ROLES.includes(auth.user.role as (typeof STAFF_ROLES)[number])
          ? ticket.messagesJson
          : JSON.stringify(readMessages(ticket.messagesJson).filter((message) => message.isInternal !== true)),
        passengerName: owner.name,
        passengerEmail: owner.email,
        pnr: booking?.pnr ?? null,
      })),
    }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('Could not load support tickets:', error);
    return NextResponse.json({ error: 'Support tickets are temporarily unavailable.' }, { status: 503 });
  }
}

export async function POST(request: Request) {
  const auth = await authenticateApiRequest(request);
  if (auth.response) return auth.response;
  const roleError = requireApiRole(auth.user, TICKET_ROLES);
  if (roleError) return roleError;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid support ticket details' }, { status: 400 });
  }
  if (
    !isRecord(body) ||
    typeof body.subject !== 'string' ||
    !body.subject.trim() ||
    body.subject.trim().length > 200 ||
    typeof body.message !== 'string' ||
    !body.message.trim() ||
    body.message.trim().length > 5000 ||
    typeof body.category !== 'string' ||
    !TICKET_CATEGORIES.includes(body.category) ||
    typeof body.priority !== 'string' ||
    !['LOW', 'MEDIUM', 'HIGH'].includes(body.priority) ||
    (body.bookingId !== undefined && body.bookingId !== null && !Number.isSafeInteger(body.bookingId))
  ) {
    return NextResponse.json({ error: 'Invalid support ticket details' }, { status: 400 });
  }

  try {
    const bookingId = body.bookingId == null ? null : Number(body.bookingId);
    if (bookingId !== null) {
      const bookingCondition =
        auth.user.role === 'SUPPORT' || auth.user.role === 'ADMIN'
          ? eq(bookings.id, bookingId)
          : and(eq(bookings.id, bookingId), eq(bookings.userId, auth.user.id));
      const [booking] = await db
        .select({ id: bookings.id })
        .from(bookings)
        .where(bookingCondition)
        .limit(1);
      if (!booking) return NextResponse.json({ error: 'Booking not found' }, { status: 404 });
    }

    const timestamp = new Date().toISOString();
    const [ticket] = await db
      .insert(supportTickets)
      .values({
        ticketCode: `SUP-${Date.now()}-${randomBytes(3).toString('hex').toUpperCase()}`,
        userId: auth.user.id,
        bookingId,
        subject: body.subject.trim(),
        category: body.category,
        priority: body.priority,
        messagesJson: JSON.stringify([{
          senderName: auth.user.name,
          senderRole: auth.user.role,
          timestamp,
          text: body.message.trim(),
        }]),
      })
      .returning();
    if (!ticket) throw new Error('Support ticket insert returned no row');

    return NextResponse.json(
      { id: ticket.id, ticket, supportTicket: ticket },
      { status: 201 }
    );
  } catch (error) {
    console.error('Could not create support ticket:', error);
    return NextResponse.json({ error: 'Support ticket could not be created.' }, { status: 503 });
  }
}
