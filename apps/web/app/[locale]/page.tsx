import { setRequestLocale } from 'next-intl/server';

import { CookieConsent } from '@/components/CookieConsent';
import { PageTexts } from '@/components/i18n/page-texts';
import { Benefits } from '@/components/landing/benefits';
import { CtaFinal } from '@/components/landing/cta-final';
import { DashboardMockup } from '@/components/landing/dashboard-mockup';
import { DemoForm } from '@/components/landing/demo-form';
import { Faq } from '@/components/landing/faq';
import { Footer } from '@/components/landing/footer';
import { Hero } from '@/components/landing/hero';
import { ModulesGrid } from '@/components/landing/modules-grid';
import { Pricing } from '@/components/landing/pricing';
import { SchoolLife } from '@/components/landing/school-life';
import { SchoolSegments } from '@/components/landing/school-segments';
import { Stats } from '@/components/landing/stats';
import { StructuredData } from '@/components/landing/structured-data';
import { TopNav } from '@/components/landing/top-nav';
import { Trust } from '@/components/landing/trust';
import type { Locale } from '@/i18n';
import { landingMetadata } from '@/lib/seo/public-metadata';

interface Props {
  params: { locale: Locale };
}

export const generateMetadata = ({ params: { locale } }: Props) => landingMetadata(locale);

/**
 * V0.5 Landing — Tunisian Editorial composition (12 sections).
 * Order locked by spec docs/superpowers/specs/2026-05-26-landing-ux-upgrade.md §3.
 */
export default function LandingPage({ params: { locale } }: Props) {
  setRequestLocale(locale);

  return (
    <PageTexts locale={locale} domains={['landing']}>
      <StructuredData />
      <main className="min-h-screen bg-paper text-ink">
        <TopNav />
        <Hero />
        <Stats />
        <SchoolSegments />
        <SchoolLife />
        <Benefits />
        <DashboardMockup />
        <ModulesGrid />
        <Trust />
        <Pricing />
        <Faq />
        <CtaFinal />
        <DemoForm />
        <Footer />
      </main>
      <CookieConsent />
    </PageTexts>
  );
}
