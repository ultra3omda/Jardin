import { describe, expect, it } from 'vitest';

import { sentryEnvironment } from './sentry-environment';

describe('sentryEnvironment', () => {
  it('tells preprod from production: both run production builds', () => {
    expect(sentryEnvironment('production', 'https://preprod.klasso.tn')).toBe('preprod');
    expect(sentryEnvironment('production', 'https://klasso.tn')).toBe('prod');
  });

  it('keeps the name of any other build', () => {
    expect(sentryEnvironment('development', 'http://localhost:3000')).toBe('development');
    expect(sentryEnvironment(undefined, undefined)).toBe('development');
  });
});
