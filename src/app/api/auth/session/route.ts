import { resolveUserFromToken } from '@/lib/auth-server.ts';
import {
  checkSessionConfiguration,
  clearSessionCookie,
  readSessionCookie,
  serializeAuthenticatedUser,
} from '@/lib/auth-api.ts';

export async function GET(request: Request) {
  const token = readSessionCookie(request);
  if (!token) return Response.json({ user: null, token: null });

  const configurationError = checkSessionConfiguration();
  if (configurationError) return configurationError;

  try {
    const user = await resolveUserFromToken(token);
    if (!user) {
      return Response.json(
        { user: null, token: null },
        { headers: { 'Set-Cookie': clearSessionCookie() } }
      );
    }

    return Response.json({ user: serializeAuthenticatedUser(user), token });
  } catch (error) {
    console.error('Session restoration failed:', error);
    return Response.json({ error: 'Unable to restore the current session' }, { status: 500 });
  }
}
