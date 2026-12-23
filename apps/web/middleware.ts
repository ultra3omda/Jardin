import createMiddleware from 'next-intl/middleware';
import { NextRequest, NextResponse } from 'next/server';

import { defaultLocale, locales } from '@/i18n';
import { routing } from '@/i18n/locale-routing';
import { detectLocale, stripLocalePrefix } from '@/lib/i18n/locale-path';
import { REFRESH_COOKIE_NAME } from '@/lib/auth/cookies';
import { loginPath, safeNextPath } from '@/lib/auth/login-redirect';
import { resolveBrandedRewrite } from '@/lib/tenant/subdomain-rewrite';

/** Pages that need a session: every folder of app/[locale]/(app), and the onboarding. */
const PROTECTED_SECTIONS = new Set([
  'absences',
  'activities',
  'admin',
  'announcements',
  'appointments',
  'billing',
  'bulletins',
  'caisse',
  'calendar',
  'canteen',
  'children',
  'classes',
  'commercial',
  'dashboard',
  'depenses',
  'discipline',
  'enrollments',
  'evaluations',
  'fournisseurs',
  'frais',
  'grade-periods',
  'health',
  'homework',
  'hr',
  'imports',
  'journal',
  'messages',
  'mon-dossier',
  'notes',
  'notifications',
  'observations',
  'onboarding',
  'parents',
  'payments',
  'profile',
  'schedule',
  'security',
  'settings',
  'students',
  'teachers',
  'transport',
]);

const BASE_DOMAIN = process.env.NEXT_PUBLIC_BASE_DOMAIN ?? 'klasso.tn';
const SUBDOMAIN_RESOLVER_ENABLED = process.env.ENABLE_SUBDOMAIN_RESOLVER === 'true';

const intlMiddleware = createMiddleware(routing);

export function middleware(request: NextRequest): NextResponse {
  const host = request.headers.get('host') ?? '';
  const path = request.nextUrl.pathname;

  // V1.7-A — Subdomain resolver (dormant, gated by ENABLE_SUBDOMAIN_RESOLVER).
  // Selective: ONLY branded pre-auth pages are rewritten to /t/{slug}. Authed
  // pages (/dashboard, the (app) group) pass through — tenant comes from the
  // JWT, never the Host (D3). Fixes the "rewrite everything → 404" bug.
  if (SUBDOMAIN_RESOLVER_ENABLED) {
    const target = resolveBrandedRewrite({
      host,
      path,
      enabled: SUBDOMAIN_RESOLVER_ENABLED,
      baseDomain: BASE_DOMAIN,
      locales,
    });
    if (target) {
      const url = request.nextUrl.clone();
      url.pathname = target;
      return NextResponse.rewrite(url);
    }
  }

  // V1.5 — Auth redirects, now locale-aware for ALL locales (fr/en/es/ar).
  const hasRefreshCookie = !!request.cookies.get(REFRESH_COOKIE_NAME);
  const stripped = stripLocalePrefix(path, locales);
  const locale = detectLocale(path, locales, defaultLocale);

  const { search, searchParams } = request.nextUrl;
  const section = stripped.split('/')[1] ?? '';

  if (PROTECTED_SECTIONS.has(section) && !hasRefreshCookie) {
    return redirectTo(request, loginPath(locale, { next: stripped + search }));
  }

  // Someone already signed in has nothing to do on these pages, except reading
  // a notice, or accepting an invitation that may be for another account.
  const hasBusinessHere =
    (stripped === '/login' && searchParams.has('message')) ||
    (stripped === '/register' && searchParams.has('token'));
  if ((stripped === '/login' || stripped === '/register') && hasRefreshCookie && !hasBusinessHere) {
    return redirectTo(request, `/${locale}${safeNextPath(searchParams.get('next'))}`);
  }

  // V0 — delegate to next-intl for locale detection / redirection.
  return intlMiddleware(request);
}

function redirectTo(request: NextRequest, path: string): NextResponse {
  return NextResponse.redirect(new URL(path, request.nextUrl.origin));
}

export const config = {
  // Skip _next, api, _vercel, and static files (anything with a dot).
  matcher: ['/((?!api|_next|_vercel|.*\\..*).*)'],
};
