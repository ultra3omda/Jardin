import { screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { renderScreen } from '@/lib/api/__tests__/render-screen';
import type { DashboardOverview } from '@/lib/api/dashboard';
import { FULL_DAY } from '@/lib/dashboard/__tests__/an-overview';
import { dashboardOf } from '@/lib/dashboard/config';

import { FigureCards } from '../figure-cards';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

const openForParent = (known: Partial<DashboardOverview>) =>
  renderScreen(
    <FigureCards
      cards={dashboardOf('PARENT', 'PRIMARY_SCHOOL')!.kpis}
      overview={{ ...FULL_DAY, ...known }}
    />,
  );
const card = (name: RegExp) => within(screen.getByRole('link', { name }));

describe('the figures of the first screen', () => {
  it('each show the sign of what they count, for the eyes only', () => {
    openForParent({});

    for (const link of screen.getAllByRole('link')) {
      const sign = link.querySelector('svg');
      expect(sign).toHaveAttribute('aria-hidden', 'true');
      expect(sign?.parentElement?.className).toMatch(/bg-category-\d text-category-\d-ink/);
    }
  });
});

describe('what a parent has left to pay', () => {
  it('is written smaller than a count: at the same size it would come out of its card', () => {
    openForParent({ amountDue: 1234567.89 });

    expect(card(/^Reste à payer/).getByText(/^1\s234\s567,890$/)).toHaveClass('text-lg');
    expect(card(/^Nouvelles notes/).getByText('3')).toHaveClass('text-2xl');
  });

  it('is written as a count when it is nothing', () => {
    openForParent({ pendingPayments: 0, amountDue: 0, overduePayments: 0 });

    expect(card(/^Reste à payer/).getByText('0')).toHaveClass('text-2xl');
  });
});
