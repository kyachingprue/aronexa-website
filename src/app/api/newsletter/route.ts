import { NextResponse } from 'next/server';
import { db } from '@/db/index.ts';
import { newsletterSubscriptions } from '@/db/schema.ts';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid subscription details' }, { status: 400 });
  }
  if (
    !isRecord(body) ||
    typeof body.email !== 'string' ||
    body.email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email.trim())
  ) {
    return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 });
  }

  try {
    const email = body.email.trim().toLowerCase();
    const [subscription] = await db
      .insert(newsletterSubscriptions)
      .values({ email })
      .onConflictDoUpdate({
        target: newsletterSubscriptions.email,
        set: { status: 'ACTIVE', updatedAt: new Date() },
      })
      .returning({ id: newsletterSubscriptions.id });
    return NextResponse.json({ ok: true, subscriptionId: subscription.id });
  } catch (error) {
    console.error('Could not save newsletter subscription:', error);
    return NextResponse.json({ error: 'Subscription could not be saved.' }, { status: 503 });
  }
}
