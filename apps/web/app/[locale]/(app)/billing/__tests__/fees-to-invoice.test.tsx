/** An invoice written by hand settles no fee: the form says it of a pupil who has some to invoice. */
import { screen, waitFor } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { LeaveQuestion } from '@/components/app-shell/leave-question';
import { invoice } from '@/lib/api/__tests__/fake-invoices';
import { closeSchool, pupil, signIn } from '@/lib/api/__tests__/fake-school-api';
import { fakeSchoolRoutes, refuseWith } from '@/lib/api/__tests__/fake-school-routes';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import type { UnpaidInstalment } from '@/lib/api/fees';
import { readsInArabic } from '@/lib/test-utils/in-arabic';
import { LOCALES, MESSAGES } from '@/lib/test-utils/in-locale';

import { CreateInvoiceModal } from '../_components/create-invoice-modal';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

const SEPTEMBER: UnpaidInstalment = {
  installmentId: 'n1',
  studentId: 's1',
  studentName: 'Yasmine Ben Ali',
  studentLeft: false,
  className: 'CP A',
  schoolYear: '2026-2027',
  feeName: 'Scolarité',
  label: 'Tranche 1',
  dueDate: '2026-09-05T00:00:00.000Z',
  amount: 80,
  installmentAmount: 80,
  invoiceId: null,
};
const JANUARY = { ...SEPTEMBER, installmentId: 'n2', label: 'Tranche 2', amount: 220 };

type Unpaid = UnpaidInstalment[] | ReturnType<typeof refuseWith>;

/** The form, in a school where Yasmine owes this. */
function open({ late = [], upcoming = [] }: { late?: Unpaid; upcoming?: Unpaid }) {
  const sent = fakeSchoolRoutes({
    'GET /api/students/directory': () => ({ items: [pupil('s1', 'Yasmine', 'Ben Ali')], total: 1 }),
    'GET /api/billing/unpaid': ({ query }) => {
      if (query.get('studentId') !== 's1') return refuseWith(400, 'NOT_ONE_PUPIL');
      return query.get('when') === 'upcoming' ? upcoming : late;
    },
    'POST /api/billing/invoices': () => invoice({ id: 'inv-9' }),
  });
  renderScreen(
    <>
      <CreateInvoiceModal onClose={() => undefined} />
      <LeaveQuestion />
    </>,
  );
  return { sent, user: userEvent.setup() };
}

async function choosePupil(user: UserEvent, typed = 'yas') {
  await user.click(screen.getAllByRole('combobox')[0]!);
  await user.type((await screen.findAllByRole('combobox')).at(-1)!, typed);
  await user.click(await screen.findByRole('option'));
}

/** The only link of the form is in what it says of the instalments. */
const link = () => screen.findByRole('link');
const notice = async () =>
  (await link()).closest('[role="status"]')?.textContent?.replace(/\s/g, ' ');

beforeEach(() => signIn('SCHOOL_ADMIN'));
afterEach(closeSchool);

describe('An invoice for a pupil who has instalments to invoice', () => {
  it('says so once the pupil is chosen, and leads to them', async () => {
    const { user } = open({ late: [SEPTEMBER], upcoming: [JANUARY] });
    expect(screen.queryByRole('link')).toBeNull();

    await choosePupil(user);

    expect(await notice()).toBe(
      'Yasmine Ben Ali a 2 échéances à facturer (300,000 TND). ' +
        'Une facture écrite ici ne les règle pas : facturez-les depuis « Impayés ».',
    );
    expect(await link()).toHaveAccessibleName('Impayés');
    expect(await link()).toHaveAttribute('href', '/frais/impayes?student=s1');
  });

  it('leads to what is to come when nothing is late', async () => {
    const { user } = open({ upcoming: [JANUARY] });

    await choosePupil(user);

    expect(await notice()).toBe(
      'Yasmine Ben Ali a 1 échéance à facturer (220,000 TND). ' +
        'Une facture écrite ici ne la règle pas : facturez-la depuis « Impayés ».',
    );
    expect(await link()).toHaveAttribute('href', '/frais/impayes?student=s1&when=upcoming');
  });

  it('counts only what is on no invoice yet', async () => {
    const { user } = open({
      late: [{ ...SEPTEMBER, invoiceId: 'i1' }],
      upcoming: [JANUARY],
    });

    await choosePupil(user);

    expect(await notice()).toMatch(/^Yasmine Ben Ali a 1 échéance à facturer \(220,000 TND\)/);
    expect(await link()).toHaveAttribute('href', '/frais/impayes?student=s1&when=upcoming');
  });

  it.each<[string, Parameters<typeof open>[0]]>([
    ['owes nothing', {}],
    ['has everything on invoices', { late: [{ ...SEPTEMBER, invoiceId: 'i1' }] }],
    // Counted by half, it would be wrong. The form serves as before.
    ['cannot be read in full', { late: [SEPTEMBER], upcoming: refuseWith(403, 'ANY') }],
  ])('says nothing of a pupil who %s', async (_case, unpaid) => {
    const { sent, user } = open(unpaid);

    await choosePupil(user);

    await waitFor(() =>
      expect(sent.filter(({ path }) => path === '/api/billing/unpaid')).toHaveLength(2),
    );
    expect(screen.queryByText(/à facturer/)).toBeNull();
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('asks for the pupil before anything has to be typed', () => {
    open({});

    expect(screen.getByLabelText('Élève')).toHaveFocus();
  });

  it('can be written all the same: a trip is not a fee', async () => {
    const { sent, user } = open({ late: [SEPTEMBER] });
    await choosePupil(user);
    await notice();

    await user.type(screen.getByLabelText('Titre'), 'Sortie au musée');
    await user.type(screen.getByLabelText('Libellé de la ligne 1'), "Billet d'entrée");
    await user.type(screen.getByLabelText('Prix unitaire de la ligne 1'), '7,5');
    await user.click(screen.getByRole('button', { name: 'Créer la facture' }));

    await waitFor(() =>
      expect(sent.filter(({ method }) => method === 'POST')).toMatchObject([
        { body: { studentId: 's1', title: 'Sortie au musée' } },
      ]),
    );
  });

  it('is left at once while only the pupil is chosen, and asks first when more is typed', async () => {
    const { user } = open({ late: [SEPTEMBER] });
    await choosePupil(user);
    const followed = vi.fn((event: Event) => event.preventDefault());
    (await link()).addEventListener('click', followed);

    await user.click(await link());
    expect(followed).toHaveBeenCalledOnce();

    await user.type(screen.getByLabelText('Titre'), 'Sortie au musée');
    await user.click(await link());
    expect(
      await screen.findByRole('dialog', { name: 'Quitter sans enregistrer ?' }),
    ).toBeInTheDocument();
    expect(followed).toHaveBeenCalledOnce();
  });
});

it.each(LOCALES)('names the page as the menu does: %s', (locale) => {
  const { invoices, shell } = MESSAGES[locale];
  expect(invoices.feesToInvoice).toContain(`<link>${shell.pages.feeUnpaid}</link>`);
});

readsInArabic('an invoice for a pupil who has instalments to invoice', {
  role: 'SCHOOL_ADMIN',
  page: () => <CreateInvoiceModal onClose={() => undefined} />,
  routes: {
    '/api/students/directory': () => ({
      items: [{ ...pupil('s1', 'ياسمين', 'بن علي'), className: 'الأولى أ' }],
      total: 1,
    }),
    '/api/billing/unpaid': () => [{ ...SEPTEMBER, studentName: 'ياسمين بن علي' }],
  },
  open: async (user) => {
    await choosePupil(user, 'ياس');
    await notice();
  },
});
