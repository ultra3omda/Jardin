'use client';

import { brandOf } from '@ecole-saas/shared';
import { QueryClientProvider } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { usePathname } from 'next/navigation';
import { useEffect, useLayoutEffect, useMemo, useState, type ReactNode } from 'react';

import { DemoBanner } from '@/components/app-shell/demo-banner';
import { LeaveQuestion } from '@/components/app-shell/leave-question';
import { MenuSkeleton } from '@/components/app-shell/menu-skeleton';
import { OutOfDateNotice } from '@/components/app-shell/out-of-date-notice';
import { Sidebar } from '@/components/app-shell/sidebar';
import { Topbar } from '@/components/app-shell/topbar';
import { OpenPage } from '@/components/app-shell/open-page';
import { PageLoader, SessionGate } from '@/components/auth/session-gate';
import { AppTexts, useAppTextsEarly } from '@/components/i18n/app-texts';
import { Skeleton } from '@/components/ui/skeleton';
import { Toaster } from '@/components/ui/toaster';
import { useRouter } from '@/i18n/routing';
import { coverDirectRequests } from '@/lib/api/http';
import { queryClient } from '@/lib/api/query-client';
import { endSession, signOutTo } from '@/lib/auth/session';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { usePageName } from '@/lib/nav/use-page-name';
import { buildBrandStyleTag } from '@/lib/tenant/brand-style-tag';
import { buildTenantUrl } from '@/lib/tenant/build-tenant-url';
import { shouldRedirectForSlugMismatch } from '@/lib/tenant/subdomain-consistency';
import { leaveOnceAgreed } from '@/lib/ui/unsaved-work';
import { usePageTitle } from '@/lib/ui/use-page-title';
import { useTabIcon } from '@/lib/ui/use-tab-icon';
import { cn } from '@/lib/utils';

const CONTENT_ID = 'contenu';
const FIRST_SCREEN = '/dashboard';
/** The way out, once the person agrees to lose what is not saved. */
const signOut = () => leaveOnceAgreed(() => void endSession());
/** The colours of the school, over those of the style sheet. */
const PAINT_ID = 'tenant-brand-vars-client';

/** The back-office: its pages, once the session is open, inside their frame. */
export function AppShellClient({ children }: { children: ReactNode }) {
  // A layout effect runs before the effects of the pages, which send requests.
  useLayoutEffect(coverDirectRequests, []);
  useAppTextsEarly();

  return (
    <QueryClientProvider client={queryClient}>
      <SessionGate>
        <AppTexts loader={<FrameLoader />}>
          <AppShell>{children}</AppShell>
        </AppTexts>
      </SessionGate>
    </QueryClientProvider>
  );
}

/**
 * The frame while its words are on their way: the menu is drawn as a skeleton on its night
 * surface, never as an empty menu.
 */
function FrameLoader() {
  const t = useTranslations('common');
  // The first screen has the narrow menu, nearly all the others the wide one.
  const isFirstScreen = (usePathname() ?? '').endsWith(FIRST_SCREEN);
  return (
    <div role="status" className="flex min-h-screen bg-page">
      <div
        className={cn(
          'hidden h-screen shrink-0 flex-col bg-night lg:flex',
          isFirstScreen ? 'w-[6.75rem]' : 'w-72',
        )}
      >
        <MenuSkeleton />
      </div>
      {/* On a phone the menu is closed: the page itself shows that something is coming. */}
      <div className="flex-1 space-y-4 p-4 lg:p-8">
        <Skeleton className="h-9 w-48" />
        <Skeleton className="h-5 w-72 max-w-full" />
        <Skeleton className="h-40 w-full rounded-lg" />
      </div>
      <span className="sr-only">{t('loading')}</span>
    </div>
  );
}

/** What is around every page: the menu, the bar at the top, and the colours of the school. */
function AppShell({ children }: { children: ReactNode }) {
  const t = useTranslations('shell');
  const tCommon = useTranslations('common');
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const tenant = useAuthStore((s) => s.tenant);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const pageName = usePageName();
  usePageTitle(pageName && `${pageName} — ${tCommon('appName')}`);

  // V1.7-A — Subdomain<->JWT slug consistency (UX guard; isolation stays on the
  // JWT, D3). If the branded host disagrees with the session tenant, log out and
  // bounce to the correct host. No-op in path mode / on the apex / when disabled.
  useEffect(() => {
    if (!tenant?.slug) return;
    const jwtSlug = tenant.slug;
    const mismatch = shouldRedirectForSlugMismatch({
      host: window.location.host,
      jwtSlug,
      enabled: process.env.NEXT_PUBLIC_ENABLE_SUBDOMAIN === 'true',
      baseDomain: process.env.NEXT_PUBLIC_BASE_DOMAIN ?? 'klasso.tn',
    });
    if (mismatch) void signOutTo(buildTenantUrl(jwtSlug, '/dashboard'));
  }, [tenant?.slug]);

  // GTM — Blocking onboarding gate. A SCHOOL_ADMIN whose organization hasn't
  // completed the personalization wizard is force-redirected to /onboarding and
  // cannot reach any (app) route until it's done. Other roles are unaffected.
  const needsOnboarding =
    user?.role === 'SCHOOL_ADMIN' && tenant != null && tenant.onboardingCompleted === false;
  useEffect(() => {
    if (needsOnboarding) router.replace('/onboarding' as never);
  }, [needsOnboarding, router]);

  // The platform and its agents have no school: they see the colours of Klasso.
  const brand = useMemo(() => (tenant ? brandOf(tenant.brand) : null), [tenant]);

  useEffect(() => {
    if (!user) return;
    let styleEl = document.getElementById(PAINT_ID);
    if (!brand) {
      styleEl?.remove();
      return;
    }
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = PAINT_ID;
      document.head.appendChild(styleEl);
    }
    styleEl.textContent = buildBrandStyleTag(brand);
  }, [brand, user]);
  useTabIcon(brand?.faviconUrl ?? null);

  if (needsOnboarding) return <PageLoader />;

  return (
    <>
      <a
        href={`#${CONTENT_ID}`}
        className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-card focus:px-4 focus:py-3 focus:text-sm focus:font-semibold focus:text-primary focus:shadow-floating"
      >
        {t('skipToContent')}
      </a>
      <div className="flex min-h-screen bg-page">
        <Sidebar onLogout={signOut} open={mobileNavOpen} onClose={() => setMobileNavOpen(false)} />
        {/* As tall as its content, or as the screen for a page that fills it (`data-fills-screen`). */}
        <div className="flex min-w-0 flex-1 flex-col has-[[data-fills-screen]]:h-dvh">
          <Topbar
            onMenuClick={() => setMobileNavOpen(true)}
            isMenuOpen={mobileNavOpen}
            onLogout={signOut}
          />
          <DemoBanner />
          <OutOfDateNotice />
          <main
            id={CONTENT_ID}
            tabIndex={-1}
            className="flex-1 px-4 pb-6 pt-2 outline-none has-[[data-fills-screen]]:min-h-0 sm:px-6 lg:px-8"
          >
            <OpenPage>{children}</OpenPage>
          </main>
        </div>
      </div>
      <LeaveQuestion />
      <Toaster />
    </>
  );
}
