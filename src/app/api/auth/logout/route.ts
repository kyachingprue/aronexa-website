import { clearSessionCookie } from '@/lib/auth-api.ts';

export async function POST() {
  return Response.json(
    { ok: true },
    { headers: { 'Set-Cookie': clearSessionCookie() } }
  );
}
