import { describe, expect, it } from 'vitest';
import { normalizeDatabaseUrl } from '../database-url.ts';

describe('database URL normalization', () => {
  it('removes matching surrounding quotes', () => {
    expect(normalizeDatabaseUrl("'postgresql://user:pass@host/db'")).toBe(
      'postgresql://user:pass@host/db'
    );
    expect(normalizeDatabaseUrl('"postgresql://user:pass@host/db"')).toBe(
      'postgresql://user:pass@host/db'
    );
  });

  it('trims whitespace and preserves unquoted URLs', () => {
    expect(normalizeDatabaseUrl(' postgresql://user:pass@host/db ')).toBe(
      'postgresql://user:pass@host/db'
    );
    expect(normalizeDatabaseUrl(undefined)).toBeUndefined();
  });
});
