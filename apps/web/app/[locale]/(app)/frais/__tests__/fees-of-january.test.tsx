import { screen } from '@testing-library/react';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import { fakeSchoolRoutes } from '@/lib/api/__tests__/fake-school-routes';
import { renderScreen } from '@/lib/api/__tests__/render-screen';

import { BulkAssignClient } from '../affectation/bulk-assign-client';
import { CreateFeeTypeModal } from '../types/create-fee-type-modal';

/** The pages are loaded in January: the school year under way began the year before. */
vi.hoisted(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-01-10T10:00:00Z') });
});

const TUITION = {
  id: 'f1',
  name: 'Scolarité',
  category: 'STANDARD',
  defaultAmount: 80,
  recurrence: 'MONTHLY',
  level: null,
  schoolYear: '2026-2027',
  active: true,
};

beforeEach(() => {
  signIn('SCHOOL_ADMIN');
  fakeSchoolRoutes({
    'GET /api/billing/fee-types': () => [TUITION],
    'GET /api/classes': () => ({ items: [], total: 0 }),
  });
});
afterEach(closeSchool);
afterAll(() => {
  vi.useRealTimers();
});

describe('In January, the year proposed is the one under way', () => {
  it('for a new fee', () => {
    renderScreen(<CreateFeeTypeModal open onClose={() => undefined} />);

    expect(screen.getByLabelText(/Année scolaire/)).toHaveValue('2026-2027');
  });

  it('for a fee given to a class', async () => {
    renderScreen(<BulkAssignClient />);

    expect(await screen.findByLabelText(/Année scolaire/)).toHaveValue('2026-2027');
  });
});
