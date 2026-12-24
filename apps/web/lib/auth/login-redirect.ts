import { locales } from '@/i18n';
import type { ErrorTexts } from '@/lib/api/error-message';
import { stripLocalePrefix } from '@/lib/i18n/locale-path';

/** Why someone is sent to the login page; the page says it (`?message=`). */
export type LoginNotice = keyof ErrorTexts['notice'];

const NOTICES: Record<LoginNotice, true> = {
  'session-expired': true,
  'password-changed': true,
  'account-deleted': true,
};

const DEFAULT_PAGE = '/dashboard';

/** Never contacted: only there to see whether an address leaves the site. */
const THIS_SITE = 'http://this-site.invalid';

/** Address of the login page, with the reason and the page to open afterwards. */
export function loginPath(
  locale: string,
  { message, next }: { message?: LoginNotice; next?: string } = {},
): string {
  const query = new URLSearchParams({
    ...(message && { message }),
    ...(next && { next }),
  }).toString();
  return `/${locale}/login${query && `?${query}`}`;
}

/** Anybody can write another reason in the address. */
export function isLoginNotice(message: string | null): message is LoginNotice {
  return message !== null && Object.keys(NOTICES).includes(message);
}

/**
 * The page to open after signing in, as `?next=` asks: a path of this site,
 * without its locale since the router adds it. Anything else opens the
 * dashboard, so that a link cannot make our login page lead elsewhere.
 */
export function safeNextPath(next: string | null): string {
  // Checked without the locale: "/fr//evil.example" hides "//evil.example".
  const path = stripLocalePrefix(next ?? '', locales);
  return staysOnSite(path) ? path : DEFAULT_PAGE;
}

function staysOnSite(path: string): boolean {
  if (!path.startsWith('/') || path.includes('\\')) return false;
  try {
    return new URL(path, THIS_SITE).origin === THIS_SITE;
  } catch {
    return false;
  }
}
