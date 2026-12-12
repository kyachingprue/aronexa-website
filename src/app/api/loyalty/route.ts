import { desc, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '@/db/index.ts';
import { loyaltyTransactions, users } from '@/db/schema.ts';
import { authenticateApiRequest } from '@/lib/api-request-auth.ts';

export async function GET(request: Request) {
  const auth = await authenticateApiRequest(request);
  if (auth.response) return auth.response;

  try {
    const [[account], transactions] = await Promise.all([
      db
        .select({ points: users.loyaltyPoints, tier: users.loyaltyTier })
        .from(users)
        .where(eq(users.id, auth.user.id))
        .limit(1),
      db
        .select()
        .from(loyaltyTransactions)
        .where(eq(loyaltyTransactions.userId, auth.user.id))
        .orderBy(desc(loyaltyTransactions.createdAt))
        .limit(100),
    ]);

    return NextResponse.json({
      points: account?.points ?? 0,
      tier: account?.tier ?? auth.user.loyaltyTier,
      transactions,
    }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('Could not load loyalty account:', error);
    return NextResponse.json({ error: 'Loyalty account is temporarily unavailable.' }, { status: 503 });
  }
}
