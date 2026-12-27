import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { LOCALES, MESSAGES, renderInLocale } from '@/lib/test-utils/render-in-locale';

import { PricePlanner } from '../price-planner';
import { priceFor, TIERS } from '../tiers';

vi.mock('@/i18n/routing', () => ({}));

const spaces = (text: string | null) => (text ?? '').replace(/\s/g, ' ');
const slider = () => screen.getByRole('slider');
const price = () => spaces(screen.getByRole('status').textContent);

describe('The figures behind the prices', () => {
  it.each(LOCALES)('are the ones that the page writes, plan by plan (%s)', (locale) => {
    const { tiers } = MESSAGES[locale].landing.pricing;

    for (const { key, month, year, upTo } of TIERS) {
      expect(tiers[key].price).toBe(String(month));
      expect(tiers[key].annualNote).toMatch(new RegExp(`\\b${year}\\b`));
      if (Number.isFinite(upTo)) expect(tiers[key].limit).toMatch(new RegExp(`\\b${upTo}\\b`));
    }
  });

  it('change of plan just after the largest school of each', () => {
    const plans = [1, 50, 51, 200, 201, 5000].map((students) => priceFor(students).tier.key);

    expect(plans).toEqual(['starter', 'starter', 'standard', 'standard', 'pro', 'pro']);
  });
});

describe('The price of a school', () => {
  it('opens on 120 pupils', () => {
    renderInLocale(<PricePlanner>{null}</PricePlanner>, 'fr');
    expect(slider()).toHaveAttribute('aria-valuetext', '120 élèves');
  });

  it.each(LOCALES)('writes the two amounts as the questions of the page do (%s)', (locale) => {
    renderInLocale(<PricePlanner>{null}</PricePlanner>, locale);

    const amounts = price().match(/\d[\d ,.]*\d/g) ?? [];
    const answer = spaces(MESSAGES[locale].landing.faq.items.price.a);
    expect(amounts).toHaveLength(3);
    for (const amount of amounts.slice(0, 2)) expect(answer).toContain(amount);
  });

  it('follows the slider: the plan, the month, the year and what a year saves', () => {
    renderInLocale(<PricePlanner>{null}</PricePlanner>, 'fr');

    fireEvent.change(slider(), { target: { value: '210' } });

    expect(price()).toContain('Formule Pro');
    expect(price()).toContain('1 050 TND par mois');
    expect(price()).toContain('8 190 TND par an');
    expect(price()).toContain('4 410 TND de moins');
  });

  it.each(LOCALES)(
    'marks the plan of that school among the three, and only that one (%s)',
    (locale) => {
      renderInLocale(<PricePlanner>{null}</PricePlanner>, locale);
      const { tiers, yours } = MESSAGES[locale].landing.pricing;
      const markedPlans = () =>
        screen
          .getAllByRole('listitem')
          .filter((plan) => within(plan).queryByText(yours))
          .map((plan) => within(plan).getByRole('heading').textContent);

      expect(markedPlans()).toEqual([tiers.standard.name]);
      fireEvent.change(slider(), { target: { value: '30' } });
      expect(markedPlans()).toEqual([tiers.starter.name]);
    },
  );

  it('writes the same figures in Arabic, with its own word for each number', () => {
    renderInLocale(<PricePlanner>{null}</PricePlanner>, 'ar');
    expect(slider()).toHaveAttribute('aria-valuetext', '120 تلميذًا');

    fireEvent.change(slider(), { target: { value: '10' } });
    expect(slider()).toHaveAttribute('aria-valuetext', '10 تلاميذ');
    expect(price()).toContain('70');
  });
});
