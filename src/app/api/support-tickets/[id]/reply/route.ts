import { and, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '@/db/index.ts';
import { notifications, supportTickets } from '@/db/schema.ts';
import { authenticateApiRequest, requireApiRole } from '@/lib/api-request-auth.ts';

const SUPPORT_ROLES = ['SUPPORT', 'ADMIN'] as const;
const TICKET_ROLES = ['PASSENGER', 'AGENT', 'SUPPORT', 'ADMIN'] as const;
const TICKET_STATUSES = ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'];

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

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await authenticateApiRequest(request);
  if (auth.response) return auth.response;
  const roleError = requireApiRole(auth.user, TICKET_ROLES);
  if (roleError) return roleError;

  const id = Number((await params).id);
  if (!Number.isSafeInteger(id) || id < 1) {
    return NextResponse.json({ error: 'A valid ticket ID is required' }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid reply details' }, { status: 400 });
  }
  if (
    !isRecord(body) ||
    typeof body.message !== 'string' ||
    !body.message.trim() ||
    body.message.trim().length > 5000 ||
    (body.status !== undefined && (typeof body.status !== 'string' || !TICKET_STATUSES.includes(body.status)))
  ) {
    return NextResponse.json({ error: 'Invalid reply details' }, { status: 400 });
  }

  try {
    const isStaff = SUPPORT_ROLES.includes(auth.user.role as (typeof SUPPORT_ROLES)[number]);
    const [ticket] = await db
      .select()
      .from(supportTickets)
      .where(and(eq(supportTickets.id, id), ...(isStaff ? [] : [eq(supportTickets.userId, auth.user.id)])))
      .limit(1);
    if (!ticket) return NextResponse.json({ error: 'Support ticket not found' }, { status: 404 });

    const internal = isStaff && body.message.trim().startsWith('[Internal Note]');
    const text = internal ? body.message.trim().slice('[Internal Note]'.length).trim() : body.message.trim();
    if (!text) return NextResponse.json({ error: 'Reply message cannot be empty' }, { status: 400 });
    const messages = readMessages(ticket.messagesJson);
    messages.push({
      senderName: auth.user.name,
      senderRole: internal ? 'INTERNAL_NOTE' : auth.user.role,
      timestamp: new Date().toISOString(),
      text,
      isInternal: internal,
    });

    const status = isStaff && typeof body.status === 'string'
      ? body.status
      : ticket.status === 'OPEN'
        ? 'IN_PROGRESS'
        : ticket.status;

    const [updatedTicket] = await db.transaction(async (tx) => {
      const [updated] = await tx
        .update(supportTickets)
        .set({ messagesJson: JSON.stringify(messages), status, updatedAt: new Date() })
        .where(eq(supportTickets.id, id))
        .returning();
      if (updated && isStaff && !internal) {
        await tx.insert(notifications).values({
          userId: ticket.userId,
          title: status === 'RESOLVED' ? 'Support case resolved' : 'Support replied',
          message: `There is an update to support ticket ${ticket.ticketCode}.`,
          type: 'SUPPORT',
          link: '/dashboard/passenger/support',
        });
      }
      return [updated];
    });

    return NextResponse.json({ ok: true, supportTicket: updatedTicket });
  } catch (error) {
    console.error(`Could not reply to support ticket ${id}:`, error);
    return NextResponse.json({ error: 'Support reply could not be saved.' }, { status: 503 });
  }
}
