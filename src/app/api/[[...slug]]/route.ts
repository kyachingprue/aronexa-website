const notFoundResponse = () => Response.json({ error: 'API route not found' }, { status: 404 });

export const DELETE = notFoundResponse;
export const GET = notFoundResponse;
export const OPTIONS = notFoundResponse;
export const PATCH = notFoundResponse;
export const POST = notFoundResponse;
export const PUT = notFoundResponse;

export function HEAD() {
  return new Response(null, { status: 404 });
}
