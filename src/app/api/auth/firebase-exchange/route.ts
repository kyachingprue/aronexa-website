import { resolveUserFromToken } from '@/lib/auth-server.ts';
import { checkSessionConfiguration, createSessionResponse } from '@/lib/auth-api.ts';

export async function POST(request: Request) {
  const authorization = request.headers.get('authorization');
  const firebaseToken = authorization?.startsWith('Bearer ')
    ? authorization.slice('Bearer '.length).trim()
    : '';
  if (!firebaseToken) {
    return Response.json({ error: 'Google authentication is required' }, { status: 401 });
  }

  const configurationError = checkSessionConfiguration();
  if (configurationError) return configurationError;

  try {
    const user = await resolveUserFromToken(firebaseToken);
    if (!user) {
      return Response.json({ error: 'Google authentication could not be verified' }, { status: 401 });
    }
    return createSessionResponse(user);
  } catch (error) {
    console.error('Google sign-in exchange failed:', error);
    return Response.json({ error: 'Unable to complete Google sign-in' }, { status: 500 });
  }
}
