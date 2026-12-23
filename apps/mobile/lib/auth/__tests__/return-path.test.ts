import { pathAfterLogin } from '../return-path';

const HOME = '/(app)/dashboard';

describe('pathAfterLogin', () => {
  it.each(['/messages/abc', '/pedagogy', '/manage/finance', '/bulletin/42'])(
    'returns to %s, which a director can open',
    (next) => {
      expect(pathAfterLogin(next, 'SCHOOL_ADMIN')).toBe(next);
    },
  );

  it.each([
    undefined,
    ['/messages', '/classes'],
    'https://evil.test/messages',
    '//evil.test/messages',
    '/\\evil.test',
    'javascript:alert(1)',
    '/login',
    '/',
    '/unknown',
  ])('opens the home page rather than %j', (next) => {
    expect(pathAfterLogin(next, 'SCHOOL_ADMIN')).toBe(HOME);
  });

  it('opens the home page when the page belongs to another role', () => {
    expect(pathAfterLogin('/commercial', 'PARENT')).toBe(HOME);
  });
});
