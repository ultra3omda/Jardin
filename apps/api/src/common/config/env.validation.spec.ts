import 'reflect-metadata';
import { describe, expect, it } from 'vitest';

import { validateEnv } from './env.validation';

/** The settings without which the API does not start. */
const REQUIRED = {
  DATABASE_URL: 'postgresql://localhost:5432/klasso',
  JWT_ACCESS_SECRET: 'a'.repeat(32),
  JWT_REFRESH_SECRET: 'b'.repeat(32),
  RESEND_API_KEY: 'not-a-real-key',
};

describe('validateEnv', () => {
  it('accepts the required settings alone', () => {
    expect(validateEnv(REQUIRED)).toMatchObject(REQUIRED);
  });

  it.each(Object.keys(REQUIRED))('names %s when it is missing', (name) => {
    expect(() => validateEnv({ ...REQUIRED, [name]: undefined })).toThrow(name);
  });

  it('accepts the proxies of the server', () => {
    expect(validateEnv({ ...REQUIRED, TRUST_PROXY: 'uniquelocal' }).TRUST_PROXY).toBe(
      'uniquelocal',
    );
  });

  // Deployments check the settings while the running version still answers. Refused
  // later, when the application is created, this one would leave no API at all.
  it.each(['true', '0.0.0.0/0'])('refuses TRUST_PROXY=%s, which would trust everyone', (value) => {
    expect(() => validateEnv({ ...REQUIRED, TRUST_PROXY: value })).toThrow(/TRUST_PROXY/);
  });
});
