import { describe, it, expect } from 'vitest';
import { loadEnv } from '../../src/config/env';

describe('loadEnv', () => {
  const validEnv = {
    MONGO_URI: 'mongodb://localhost:27017/test',
    JWT_SECRET: 'test-secret',
    SUPABASE_URL: 'https://example.supabase.co',
    SUPABASE_SERVICE_KEY: 'service-key',
  };

  it('returns typed config when all required vars are present, with defaults filled in', () => {
    const result = loadEnv(validEnv);

    expect(result.MONGO_URI).toBe(validEnv.MONGO_URI);
    expect(result.PORT).toBe(5000);
    expect(result.SUPABASE_BUCKET).toBe('photocon-images');
  });

  it('throws naming JWT_SECRET when it is missing', () => {
    const { JWT_SECRET, ...rest } = validEnv;
    expect(() => loadEnv(rest)).toThrow(/JWT_SECRET/);
  });

  it('throws naming MONGO_URI when it is missing', () => {
    const { MONGO_URI, ...rest } = validEnv;
    expect(() => loadEnv(rest)).toThrow(/MONGO_URI/);
  });
});
