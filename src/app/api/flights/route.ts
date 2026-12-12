import { NextResponse } from 'next/server';
import { authenticateApiRequest, requireApiRole } from '@/lib/api-request-auth.ts';
import { searchInventoryFlights } from '@/lib/provider-gateway.ts';

const FLIGHT_OPERATIONS_ROLES = ['OPERATOR', 'ADMIN'] as const;

export async function GET(request: Request) {
  const auth = await authenticateApiRequest(request);
  if (auth.response) return auth.response;
  const roleError = requireApiRole(auth.user, FLIGHT_OPERATIONS_ROLES);
  if (roleError) return roleError;

  try {
    const flights = await searchInventoryFlights({ sortBy: 'recommended' });
    return NextResponse.json({ flights }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('Could not load flight inventory:', error);
    return NextResponse.json({ error: 'Flight inventory is temporarily unavailable.' }, { status: 503 });
  }
}
