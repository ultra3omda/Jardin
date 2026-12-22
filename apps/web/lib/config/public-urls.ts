/**
 * Public URLs of the deployed apps, read from build-time environment.
 *
 * `NEXT_PUBLIC_*` variables are inlined by Next.js only when referenced as a
 * literal `process.env.NAME`, so each one is read statically here.
 */

const DEFAULT_APP_URL = 'https://klasso.tn';
const DEFAULT_MOBILE_WEB_URL = 'https://app.klasso.tn';

function resolveUrl(value: string | undefined, fallback: string): string {
  const candidate = value?.trim() ? value.trim() : fallback;
  return candidate.replace(/\/+$/, '');
}

/** Base URL of the web back-office (no trailing slash). */
export function getAppUrl(): string {
  return resolveUrl(process.env.NEXT_PUBLIC_APP_URL, DEFAULT_APP_URL);
}

/** Base URL of the mobile app's web build (no trailing slash). */
export function getMobileWebUrl(): string {
  return resolveUrl(process.env.NEXT_PUBLIC_MOBILE_WEB_URL, DEFAULT_MOBILE_WEB_URL);
}
