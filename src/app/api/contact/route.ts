import { NextResponse } from 'next/server';
import { db } from '@/db/index.ts';
import { contactInquiries } from '@/db/schema.ts';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid inquiry details' }, { status: 400 });
  }
  if (
    !isRecord(body) ||
    typeof body.name !== 'string' ||
    !body.name.trim() ||
    body.name.trim().length > 150 ||
    typeof body.email !== 'string' ||
    body.email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email.trim()) ||
    typeof body.message !== 'string' ||
    !body.message.trim() ||
    body.message.trim().length > 5000
  ) {
    return NextResponse.json({ error: 'Complete each field with valid details.' }, { status: 400 });
  }

  try {
    const [inquiry] = await db
      .insert(contactInquiries)
      .values({
        name: body.name.trim(),
        email: body.email.trim().toLowerCase(),
        message: body.message.trim(),
      })
      .returning({ id: contactInquiries.id });
    return NextResponse.json({ ok: true, inquiryId: inquiry.id }, { status: 201 });
  } catch (error) {
    console.error('Could not save contact inquiry:', error);
    return NextResponse.json({ error: 'Inquiry could not be saved.' }, { status: 503 });
  }
}
