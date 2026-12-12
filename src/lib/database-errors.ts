const CONNECTION_ERROR_CODES = new Set([
  '08000',
  '08001',
  '08003',
  '08006',
  '08007',
  '08P01',
  '57P01',
  '57P02',
  '57P03',
  'ECONNREFUSED',
  'ECONNRESET',
  'ETIMEDOUT',
  'EHOSTUNREACH',
  'ENETUNREACH',
  'ENOTFOUND',
]);

export function isDatabaseUnavailableError(error: unknown): boolean {
  const pending: unknown[] = [error];
  const visited = new Set<object>();

  while (pending.length > 0) {
    const current = pending.pop();
    if (typeof current !== 'object' || current === null || visited.has(current)) continue;
    visited.add(current);

    const value = current as { code?: unknown; message?: unknown; cause?: unknown };
    if (typeof value.code === 'string' && CONNECTION_ERROR_CODES.has(value.code)) return true;
    if (
      typeof value.message === 'string' &&
      /connection terminated|connection timeout|timeout exceeded when trying to connect|connect etimedout/i.test(
        value.message
      )
    ) {
      return true;
    }
    if (value.cause) pending.push(value.cause);
  }

  return false;
}
