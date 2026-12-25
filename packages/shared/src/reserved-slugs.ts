/**
 * Names that a school can never take as its address (`<name>.klasso.tn`): the
 * sites of Klasso itself, and the names that mail and DNS depend on. Creating or
 * deleting one of them for a school would cut a service off.
 *
 * A site added to `deploy/caddy/klasso.caddy` has to be added here: a test compares.
 */
export const RESERVED_SLUGS: ReadonlySet<string> = new Set([
  // Sites of Klasso
  'www',
  'app',
  'api',
  'next',
  'preprod',
  'app-preprod',
  'api-preprod',
  // Kept for later
  'admin',
  'assets',
  'auth',
  'cdn',
  'dashboard',
  'docs',
  'static',
  'status',
  'support',
  // Mail and DNS
  'mail',
  'mx',
  'smtp',
  'imap',
  'pop',
  'webmail',
  'autodiscover',
  'autoconfig',
  'dkim',
  'ns1',
  'ns2',
]);

/**
 * How the address of a public demo school starts. Anybody signs in there with one click, so
 * nothing ever leaves it: no e-mail, no SMS, no notification.
 */
export const DEMO_SLUG_PREFIX = 'demo-';

/** Whether a new school has to take another address. */
export function isReservedForKlasso(slug: string): boolean {
  return RESERVED_SLUGS.has(slug) || slug.startsWith(DEMO_SLUG_PREFIX);
}
