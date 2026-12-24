import { screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { closeSchool, fakeSchoolApi, refuse, signIn } from '@/lib/api/__tests__/fake-school-api';
import { closureDetail, movement } from '@/lib/api/__tests__/fake-till';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import type { AuthTenant } from '@/lib/auth/types';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { readsInArabic } from '@/lib/test-utils/in-arabic';

import ClosurePage from '../page';

const ONE = '/api/cash-register/closures/till-1';

const open = (answer: unknown) => {
  fakeSchoolApi({ [ONE]: () => answer });
  renderScreen(<ClosurePage params={{ id: 'till-1' }} />);
};

beforeEach(() => {
  signIn('STAFF');
  useAuthStore.setState({ tenant: { timezone: 'Africa/Tunis' } as AuthTenant });
});
afterEach(closeSchool);

describe('a closing of the till', () => {
  it('says who opened and closed it, and why money was missing', async () => {
    open(closureDetail({ countedAmount: 120, variance: -4.5, notes: 'Billet déchiré' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Clôture du 05/10/2026' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/^Ouverte le .* par Nadia Trabelsi$/)).toBeInTheDocument();
    expect(screen.getByText(/^Clôturée le .* par Sami Gharbi$/)).toBeInTheDocument();
    expect(screen.getByText('Billet déchiré')).toBeInTheDocument();
    expect(screen.getByText(/^Manquant : 4,500\sTND$/)).toBeInTheDocument();
  });

  it('shows every movement of the day', async () => {
    open(closureDetail());

    const movements = await screen.findByRole('table', { name: 'Mouvements' });
    expect(within(movements).getAllByRole('row')).toHaveLength(3);
    expect(movements).toHaveTextContent('Facture 2026-000123, Yasmine Ben Ali');
  });

  it('says that there is none', async () => {
    open(refuse(404, { code: 'CASH_SESSION_NOT_FOUND' }));
    expect(await screen.findByText('Clôture introuvable')).toBeInTheDocument();
  });

  it('can be asked again when it did not load', async () => {
    open(refuse(503));
    expect(await screen.findByText('Impossible de charger la clôture.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Réessayer' })).toBeInTheDocument();
  });
});

readsInArabic('a closing of the till', {
  role: 'SCHOOL_ADMIN',
  page: () => <ClosurePage params={{ id: 'till-1' }} />,
  routes: {
    [ONE]: () =>
      closureDetail({
        openedByName: 'نادية الطرابلسي',
        closedByName: 'سامي الغربي',
        notes: 'ورقة ممزّقة',
        movements: [movement({ label: 'بيع لمجة', createdByName: 'سامي الغربي' })],
      }),
  },
});
