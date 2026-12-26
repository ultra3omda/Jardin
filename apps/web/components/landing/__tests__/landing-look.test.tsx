import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { cleanup, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { LOCALES, MESSAGES, renderInLocale } from '@/lib/test-utils/render-in-locale';

import { CtaFinal } from '../cta-final';
import { Hero } from '../hero';
import { Pricing } from '../pricing';
import { TopNav } from '../top-nav';

vi.mock('@/i18n/routing', () => ({
  Link: ({ children, locale: _locale, ...props }: { children: ReactNode; locale?: string }) => (
    <a {...props}>{children}</a>
  ),
  usePathname: () => '/',
}));

afterEach(cleanup);

const WEB = resolve(__dirname, '../../..');
const read = (file: string) => readFileSync(resolve(WEB, file), 'utf8');
/** A style sheet without its comments: a comment may name what it replaced. */
const rules = (file: string) => read(file).replace(/\/\*[\s\S]*?\*\//g, '');

/**
 * The one filled button of a screen: in the colour of the action, or on a dark band, where that
 * colour would not stand out, in the colour of a card with its words in the colour of the action.
 */
const has = (link: HTMLElement, name: string) => link.classList.contains(name);
// An outlined button also stands on the card colour: its outline is what tells it apart.
const isFilled = (link: HTMLElement) =>
  has(link, 'bg-primary') ||
  (has(link, 'bg-card') && has(link, 'text-primary') && !has(link, 'border'));

describe('the public site has one filled button per screen', () => {
  it.each(LOCALES)(
    '%s: the demo link of the bar is outlined, the one of the top is filled',
    (locale) => {
      const name = MESSAGES[locale].landing.demoForm.title;

      const bar = renderInLocale(<TopNav />, locale);
      const inBar = within(bar.container).getAllByRole('link', { name });
      expect(inBar.filter(isFilled)).toEqual([]);
      cleanup();

      const top = renderInLocale(<Hero />, locale);
      const links = within(top.container).getAllByRole('link');
      expect(links.filter(isFilled).map((link) => link.textContent)).toEqual([name]);
    },
  );

  it('fills the button of the plan most schools take, and outlines the two others', () => {
    renderInLocale(<Pricing />, 'fr');

    const asks = screen.getAllByRole('link', { name: MESSAGES.fr.landing.pricing.cta });
    expect(asks.map(isFilled)).toEqual([false, true, false]);
    expect(screen.getByText(MESSAGES.fr.landing.pricing.featuredLabel)).toBeVisible();
  });

  it('fills one of the two buttons of the last call', () => {
    renderInLocale(<CtaFinal />, 'fr');

    expect(screen.getAllByRole('link').map(isFilled)).toEqual([true, false]);
  });
});

describe('the movement of the public site', () => {
  it('is one arrival, at the top, that nothing waits for', () => {
    const { container } = renderInLocale(<Hero />, 'fr');

    expect(container.querySelectorAll('.landing-arrival')).toHaveLength(1);
    expect(container.querySelector('.landing-arrival video')).not.toBeNull();
    expect(container.innerHTML).not.toMatch(/opacity:\s*0|animate-/);
  });

  it('is written in the style sheet of the public pages, and silent for those who asked for less', () => {
    const sheet = rules('components/landing/landing.css');
    const [, moving = ''] =
      /@media \(prefers-reduced-motion: no-preference\) \{([\s\S]*?)\n\}/.exec(sheet) ?? [];

    expect(moving).toContain('animation: landing-arrival 320ms');
    expect(sheet.replace(moving, '')).not.toMatch(/animation:/);
    expect(sheet).not.toMatch(/opacity/);
  });

  it('left the style sheet of the whole site, with the colours of the old public site', () => {
    const everywhere = rules('app/globals.css');

    expect(everywhere).not.toMatch(/@keyframes|\.reveal|\.hero-grid|\.paper-grain|\.landing-photo/);
    expect(everywhere).not.toMatch(
      /--(?:paper|ink|terracotta|ochre|olive|rose-dust|teal-deep)(?:-2|-edge|-mute)?:/,
    );
    expect(everywhere).not.toContain('oklch');
    expect(read('tailwind.config.ts')).not.toMatch(
      /oklch|terracotta|ochre|olive|rose-dust|teal-deep|glow-pulse|'fade-up'|float:/,
    );
  });

  it('draws nothing with a colour of its own', () => {
    expect(rules('components/landing/landing.css')).not.toMatch(
      /#[0-9a-f]{3,8}\b|rgba?\(|oklch\(/i,
    );
  });
});
