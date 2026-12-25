/**
 * What a failed login leads to. The logic is pure (no React), so that every
 * branch is tested without rendering the screen.
 */
import { ApiError, NETWORK_ERROR_CODE } from '../../api/client';
import { interpretDemoError, interpretLoginError, TENANT_SLUG_REQUIRED } from '../login-flow';

describe('interpretLoginError', () => {
  it('asks for tenant selection with the available slugs', () => {
    const err = new ApiError(400, 'Multiple accounts', TENANT_SLUG_REQUIRED, {
      availableTenantSlugs: ['les-jasmins', 'demo-ecole'],
    });

    expect(interpretLoginError(err)).toEqual({
      type: 'tenant-required',
      slugs: ['les-jasmins', 'demo-ecole'],
    });
  });

  it('falls back to empty slug list when details are missing', () => {
    const err = new ApiError(400, 'Multiple accounts', TENANT_SLUG_REQUIRED);

    expect(interpretLoginError(err)).toEqual({ type: 'tenant-required', slugs: [] });
  });

  it.each([
    ['invalidCredentials', new ApiError(401, 'Invalid credentials')],
    ['invalidCredentials', new ApiError(400, 'email must be an email')],
    ['locked', new ApiError(403, 'Locked', 'ACCOUNT_TEMPORARILY_LOCKED')],
    ['emailNotVerified', new ApiError(403, 'Not verified', 'EMAIL_NOT_VERIFIED')],
    ['givenPasswordExpired', new ApiError(403, 'Too easy', 'GIVEN_PASSWORD_EXPIRED')],
    ['tooManyTries', new ApiError(429, 'Too Many Requests')],
    ['offline', new ApiError(0, 'No network', NETWORK_ERROR_CODE)],
    ['unavailable', new ApiError(502, 'Bad gateway')],
    ['unavailable', new Error('something else')],
  ])('says "%s"', (reason, err) => {
    expect(interpretLoginError(err)).toEqual({ type: 'failed', reason });
  });
});

describe('interpretDemoError', () => {
  it.each([
    ['offline', new ApiError(0, 'No network', NETWORK_ERROR_CODE)],
    ['tooManyTries', new ApiError(429, 'Too Many Requests')],
    ['demoUnavailable', new ApiError(503, 'Demo not seeded')],
    ['demoUnavailable', new ApiError(401, 'Unknown persona')],
  ])('says "%s"', (reason, err) => {
    expect(interpretDemoError(err)).toBe(reason);
  });
});
