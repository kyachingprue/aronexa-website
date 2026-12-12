import type { AuthenticatedUser, UserRole } from './auth-server.ts';
import { getBearerToken, readSessionCookie } from './auth-api.ts';
import { resolveUserFromToken } from './auth-server.ts';

type AuthenticatedRequestResult =
  | { user: AuthenticatedUser; response: null }
  | { user: null; response: Response };

export async function authenticateApiRequest(request: Request): Promise<AuthenticatedRequestResult> {
  const token = getBearerToken(request) ?? readSessionCookie(request);
  if (!token) {
    return {
      user: null,
      response: Response.json({ error: 'Authentication required' }, { status: 401 }),
    };
  }

  try {
    const user = await resolveUserFromToken(token);
    if (!user) {
      return {
        user: null,
        response: Response.json({ error: 'Invalid or expired session' }, { status: 401 }),
      };
    }
    return { user, response: null };
  } catch (error) {
    console.error('Could not authenticate API request:', error);
    return {
      user: null,
      response: Response.json({ error: 'Authentication is temporarily unavailable.' }, { status: 503 }),
    };
  }
}

export function requireApiRole(
  user: AuthenticatedUser,
  allowedRoles: readonly UserRole[]
): Response | null {
  if (allowedRoles.includes(user.role)) return null;
  return Response.json({ error: 'You do not have permission to perform this action.' }, { status: 403 });
}
