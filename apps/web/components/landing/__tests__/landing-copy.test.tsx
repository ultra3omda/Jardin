import { cleanup, screen, within } from '@testing-library/react';
import type { ReactElement, ReactNode } from 'react';
import { renderToString } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { CookieConsent } from '@/components/CookieConsent';

import { Benefits } from '../benefits';
import { CtaFinal } from '../cta-final';
import { DashboardMockup } from '../dashboard-mockup';
import { DemoForm } from '../demo-form';
import { Faq } from '../faq';
import { Footer } from '../footer';
import { Hero } from '../hero';
import { ModulesGrid } from '../modules-grid';
import { Pricing } from '../pricing';
import { SchoolLife } from '../school-life';
import { SchoolSegments } from '../school-segments';
import { Stats } from '../stats';
import { TopNav } from '../top-nav';
import { Trust } from '../trust';
import { inLocale, latinWords, LOCALES, MESSAGES, renderInLocale } from '@/lib/test-utils/render-in-locale';

vi.mock('@/i18n/routing', () => ({
  Link: ({ children, locale: _locale, ...props }: { children: ReactNode; locale?: string }) => (
    <a {...props}>{children}</a>
  ),
  usePathname: () => '/',
}));

beforeEach(() => {
  window.localStorage.clear();
});

/** Every text of a language with its place, such as `landing.faq.items.0.q`. */
function textsOf(value: unknown, path: string): [path: string, text: string][] {
  if (typeof value !== 'object' || value === null) return [[path, String(value)]];
  return Object.entries(value).flatMap(([key, child]) => textsOf(child, `${path}.${key}`));
}

const publicTexts = (locale: keyof typeof MESSAGES) => [
  ...textsOf(MESSAGES[locale].cookies, 'cookies'),
  ...textsOf(MESSAGES[locale].landing, 'landing'),
];

/** What the site used to say and must not say again, with the reason. */
const UNTRUE: [reason: string, words: RegExp][] = [
  ['hosts that Klasso has left', /neon|vercel|railway/i],
  ['a service level or a public API, which do not exist', /\bSLA\b|99[.,]\d|\bAPI\b/],
  ['a year, a season or a version, which go out of date', /\b20\d\d\b|\bv\d|roadmap|خارطة/i],
  ['an answer delay or a trial that nobody guarantees', /\b(24|30)\b/],
  ['a certificate that nobody has issued', /100 ?%|conform|compliant|certifi|RGPD|GDPR/i],
  ['words of developers', /multi-?tenant|SaaS|CRUD|onboarding/i],
  [
    'pages in French only, which are translated',
    /encore en français|still in French|siguen en francés|ما زالت?/i,
  ],
];

describe('texts of the public site', () => {
  it.each(['en', 'es', 'ar'] as const)('%s has the same texts as French, none empty', (locale) => {
    const places = (texts: [string, string][]) => texts.map(([path]) => path).sort();
    expect(places(publicTexts(locale))).toEqual(places(publicTexts('fr')));
    expect(publicTexts(locale).filter(([, text]) => !text.trim())).toEqual([]);
  });

  it.each(LOCALES)('%s only promises what exists', (locale) => {
    const untrue = publicTexts(locale).flatMap(([path, text]) =>
      UNTRUE.filter(([, words]) => words.test(text)).map(([reason]) => `${path}: ${reason}`),
    );
    expect(untrue).toEqual([]);
  });

  it.each(LOCALES)('%s announces as many modules as it lists', (locale) => {
    renderInLocale(<ModulesGrid />, locale);
    const count = screen.getAllByRole('heading', { level: 3 }).length;
    expect(screen.getByText(new RegExp(`\\b${count}\\b`))).toBeInTheDocument();
    cleanup();

    renderInLocale(<Stats />, locale);
    expect(screen.getByText(String(count))).toBeInTheDocument();
    cleanup();

    renderInLocale(<Pricing />, locale);
    expect(screen.getByText(new RegExp(`\\b${count}\\b`))).toBeInTheDocument();
  });
});

const SECTIONS: [name: string, section: ReactElement][] = [
  ['menu', <TopNav key="menu" />],
  ['hero', <Hero key="hero" />],
  ['figures', <Stats key="figures" />],
  ['types of school', <SchoolSegments key="types" />],
  ['a day at school', <SchoolLife key="day" />],
  ['reasons', <Benefits key="reasons" />],
  ['dashboard example', <DashboardMockup key="dashboard" />],
  ['modules', <ModulesGrid key="modules" />],
  ['data', <Trust key="data" />],
  ['prices', <Pricing key="prices" />],
  ['questions', <Faq key="questions" />],
  ['last call', <CtaFinal key="call" />],
  ['demo form', <DemoForm key="form" />],
  ['footer', <Footer key="footer" />],
  ['cookie notice', <CookieConsent key="cookies" />],
];

describe('the top of the page', () => {
  it('can be read before any script has run', () => {
    const page = renderToString(inLocale(<Hero />, 'fr'));

    expect(page).toContain(MESSAGES.fr.landing.hero.title.replace(/'/g, '&#x27;'));
    expect(page).not.toContain('opacity:0');
  });
});

describe('Arabic site', () => {
  it.each(SECTIONS)('%s has no French left', (_, section) => {
    const { container } = renderInLocale(section, 'ar');
    expect(container).not.toBeEmptyDOMElement();
    expect(latinWords(container)).toEqual([]);
  });

  it('announces the French tagline as French', () => {
    renderInLocale(<Hero />, 'ar');
    const tagline = screen.getByText(MESSAGES.fr.common.tagline);
    expect(tagline).toHaveAttribute('lang', 'fr');
    expect(tagline).toHaveAttribute('dir', 'ltr');
  });
});

describe('actions', () => {
  it.each(LOCALES)('%s asks for a demo with the same words everywhere', (locale) => {
    const name = MESSAGES[locale].landing.demoForm.title;
    for (const section of [<TopNav key="menu" />, <Hero key="hero" />, <CtaFinal key="call" />]) {
      const { container } = renderInLocale(section, locale);
      const links = within(container).getAllByRole('link', { name });
      expect(links[0]).toHaveAttribute('href', '#demo-form');
      cleanup();
    }
  });
});
