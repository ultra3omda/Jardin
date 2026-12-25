import { screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { closeSchool, fakeSchoolApi, signIn } from '@/lib/api/__tests__/fake-school-api';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import type { AuthTenant } from '@/lib/auth/types';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { StatsClient } from '../stats-client';

const STATS = '/api/canteen/reservations/stats';

beforeEach(() => {
  signIn('STAFF');
  // One in the morning at the school, still the evening before in UTC and in Tunisia.
  useAuthStore.setState({ tenant: { timezone: 'Asia/Dubai' } as AuthTenant });
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-01T21:00:00Z') });
});
afterEach(() => {
  vi.useRealTimers();
  closeSchool();
});

describe('Statistiques de la cantine', () => {
  it('opens on the last week, up to the day it is at the school', async () => {
    const requested = fakeSchoolApi({ [STATS]: () => ({ perDay: [], regimes: [] }) });
    renderScreen(<StatsClient />);

    expect(await screen.findByText('Aucune réservation sur cette période.')).toBeInTheDocument();
    expect(screen.getByLabelText('Du')).toHaveValue('2026-11-25');
    expect(screen.getByLabelText('Au')).toHaveValue('2026-12-02');
    expect(requested).toEqual([`${STATS}?from=2026-11-25&to=2026-12-02`]);
  });

  it('shows how many meals each diet took, and what counts as standard', async () => {
    fakeSchoolApi({
      [STATS]: () => ({
        perDay: [{ date: '2026-12-01T00:00:00.000Z', count: 3 }],
        regimes: [
          { regime: 'STANDARD', count: 2 },
          { regime: 'NO_PORK', count: 1 },
        ],
      }),
    });
    renderScreen(<StatsClient />);

    expect(await screen.findByRole('table', { name: 'Repas par régime' })).toBeInTheDocument();
    expect(screen.getByRole('row', { name: /^Standard 2 67\s%$/ })).toBeInTheDocument();
    expect(screen.getByRole('row', { name: /^Sans porc 1 33\s%$/ })).toBeInTheDocument();
    expect(screen.getByText('Un enfant sans fiche régime compte en Standard.')).toBeVisible();
    expect(screen.getByRole('img', { name: '3 repas le 01/12/2026' })).toBeInTheDocument();
  });
});
