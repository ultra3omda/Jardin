import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import { fakeSchoolRoutes, refuseWith } from '@/lib/api/__tests__/fake-school-routes';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import { MOST_UNPAID, type Reminders, type UnpaidInstalment } from '@/lib/api/fees';
import type { AuthTenant } from '@/lib/auth/types';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { LOCALES, MESSAGES } from '@/lib/test-utils/in-locale';
import { useToastStore } from '@/lib/ui/use-toast';

import UnpaidPage from '../page';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

const LINA: UnpaidInstalment = {
  installmentId: 'n1',
  studentId: 's1',
  studentName: 'Lina Ben Ali',
  studentLeft: false,
  className: 'CP A',
  schoolYear: '2026-2027',
  feeName: 'Scolarité',
  label: 'Tranche 1',
  dueDate: '2026-10-05T00:00:00.000Z',
  amount: 80,
  installmentAmount: 80,
  invoiceId: null,
};
const LINA_NEXT: UnpaidInstalment = { ...LINA, installmentId: 'n2', label: 'Tranche 2' };
/** Invoiced, and paid in part. */
const NOUR: UnpaidInstalment = {
  ...LINA,
  installmentId: 'n3',
  studentId: 's2',
  studentName: 'Nour Trabelsi',
  amount: 30,
  invoiceId: 'i1',
};

type Routes = Parameters<typeof fakeSchoolRoutes>[0];
type Sent = ReturnType<typeof fakeSchoolRoutes>;
const INVOICE = '/api/billing/unpaid/invoice';
const REMIND = '/api/billing/unpaid/remind';

function open(unpaid: () => UnpaidInstalment[], routes: Routes = {}) {
  signIn('SCHOOL_ADMIN');
  const sent = fakeSchoolRoutes({
    'GET /api/billing/unpaid': unpaid,
    'GET /api/billing/fee-types': () => [
      { id: 'f1', name: 'Scolarité', schoolYear: '2026-2027' },
      { id: 'f0', name: 'Scolarité', schoolYear: '2025-2026' },
    ],
    'GET /api/classes': () => ({
      items: [{ id: 'c1', name: 'CP A', level: 'CP', schoolYear: '2026-2027' }],
      total: 1,
    }),
    ...routes,
  });
  renderScreen(<UnpaidPage />);
  return { sent, user: userEvent.setup() };
}

const rowOf = async (name: RegExp) => within(await screen.findByRole('row', { name }));
const asked = (sent: Sent) =>
  Object.fromEntries(sent.filter(({ path }) => path === '/api/billing/unpaid').at(-1)!.query);
const sentTo = (sent: Sent, to: string) =>
  sent.filter(({ path }) => path === to).map(({ body }) => body);
const said = () => useToastStore.getState().toasts.map(({ message }) => message);
/** What the page says once it has acted, until it is closed. */
const news = async () =>
  within(await screen.findByRole('status', { name: 'Résultat' }))
    .getAllByRole('listitem')
    .map(({ textContent }) => textContent);
const confirm = async (user: ReturnType<typeof userEvent.setup>, name: string) =>
  user.click(within(await screen.findByRole('dialog')).getByRole('button', { name }));

afterEach(() => {
  closeSchool();
  useToastStore.getState().clear();
});

describe('What families still owe', () => {
  it('starts with what is late: who, for what, since when, and what is left', async () => {
    const { sent } = open(() => [{ ...NOUR, studentLeft: true }]);

    const row = await rowOf(/Nour Trabelsi/);

    for (const text of [
      'Ancien élève',
      'CP A',
      'Scolarité, Tranche 1',
      '2026-2027',
      '05/10/2026',
    ]) {
      expect(row.getByText(text)).toBeInTheDocument();
    }
    expect(row.getByText(/^30,000.TND$/)).toBeInTheDocument();
    expect(row.getByText(/^sur 80,000.TND$/)).toBeInTheDocument();
    expect(asked(sent)).toEqual({ when: 'late' });
    expect(screen.getByText(/^1 échéance, 30,000.TND à encaisser$/)).toBeInTheDocument();
  });

  it('shows what is to come, by class, by year and by fee', async () => {
    const { sent, user } = open(() => [LINA]);
    await rowOf(/Lina/);

    await user.click(screen.getByRole('tab', { name: 'À venir' }));
    await user.selectOptions(screen.getByLabelText('Classe'), 'c1');
    await user.selectOptions(screen.getByLabelText('Année scolaire'), '2026-2027');
    await user.selectOptions(screen.getByLabelText('Frais'), 'f1');

    await waitFor(() =>
      expect(asked(sent)).toEqual({
        when: 'upcoming',
        classId: 'c1',
        schoolYear: '2026-2027',
        feeTypeId: 'f1',
      }),
    );
    expect(screen.queryByRole('button', { name: 'Relancer les parents' })).toBeNull();
  });

  it('shows everything again when nothing matches', async () => {
    const { sent, user } = open(() => []);
    await screen.findByText('Aucune échéance en retard');

    await user.selectOptions(await screen.findByLabelText('Classe'), 'c1');
    expect(await screen.findByText('Rien ne correspond à ce choix.')).toBeInTheDocument();
    expect(asked(sent)).toEqual({ when: 'late', classId: 'c1' });
    await user.click(screen.getByRole('button', { name: 'Tout afficher' }));

    expect(await screen.findByText('Aucune échéance en retard')).toBeInTheDocument();
    expect(screen.getByLabelText('Classe')).toHaveValue('');
    expect(asked(sent)).toEqual({ when: 'late' });
  });

  it('says that nobody is late', async () => {
    open(() => []);

    expect(await screen.findByText('Aucune échéance en retard')).toBeInTheDocument();
    expect(
      screen.getByText('Toutes les échéances de frais dues à ce jour sont réglées.'),
    ).toBeInTheDocument();
  });

  // An invoice made by hand is late too, and is not in this list.
  it.each(LOCALES)('says where the other invoices are, by the name of the menu: %s', (locale) => {
    const { shell, unpaid } = MESSAGES[locale];
    expect(unpaid.intro).toContain(shell.pages.billing);
  });

  it('says that there are more than it can show', async () => {
    open(() =>
      Array.from({ length: MOST_UNPAID }, (_, i) => ({ ...LINA, installmentId: `n${i}` })),
    );

    expect(await screen.findByText(/^Seules les 1.000 échéances les plus anciennes/)).toBeVisible();
  });

  it('is for the direction only', () => {
    signIn('TEACHER');
    const sent = fakeSchoolRoutes({});
    renderScreen(<UnpaidPage />);

    expect(screen.getByText('Seule la direction peut voir les impayés.')).toBeInTheDocument();
    expect(sent).toEqual([]);
  });
});

describe('An instalment to collect', () => {
  it('is invoiced once this is confirmed, and can then be collected', async () => {
    let unpaid = [LINA];
    const { sent, user } = open(() => unpaid, {
      [`POST ${INVOICE}`]: () => {
        unpaid = [{ ...LINA, invoiceId: 'i7' }];
        return { invoices: 1, installments: 1, amount: 80, skipped: 0 };
      },
    });
    const name = 'Facturer : Lina Ben Ali, Scolarité, Tranche 1';
    await user.click(await screen.findByRole('button', { name }));
    const dialog = within(await screen.findByRole('dialog'));
    expect(dialog.getByText('Facturer 1 échéance ?')).toBeInTheDocument();
    expect(
      dialog.getByText(/^1 facture de 80,000.TND\. Les parents la voient dans leur application\.$/),
    ).toBeInTheDocument();
    expect(sentTo(sent, INVOICE)).toEqual([]);

    await confirm(user, 'Facturer');

    expect(await news()).toEqual(['1 facture créée.']);
    // The button that was pressed is gone: whoever uses the keyboard goes on from here.
    expect(screen.getByRole('status', { name: 'Résultat' })).toHaveFocus();
    expect(sentTo(sent, INVOICE)).toEqual([{ installmentIds: ['n1'] }]);
    const collect = (await rowOf(/Lina/)).getByRole('link', { name: /^Encaisser/ });
    expect(collect).toHaveAttribute('href', '/billing/i7?receive=1');
    await user.click(screen.getByRole('button', { name: 'Fermer le message' }));
    expect(screen.queryByRole('status', { name: 'Résultat' })).toBeNull();
  });

  it.each([
    ['PRIMARY', 'élève'],
    ['KINDERGARTEN', 'enfant'],
  ] as const)(
    'says how many invoices that makes: one per pupil and per day (%s)',
    async (type, pupil) => {
      useAuthStore.setState({ tenant: { type } as AuthTenant });
      const november = { label: 'Tranche 2', dueDate: '2026-11-05T00:00:00.000Z' };
      const { user } = open(() => [
        LINA,
        { ...LINA, installmentId: 'n5', feeName: 'Cantine', amount: 20.5 },
        { ...LINA, installmentId: 'n6', studentId: 's3', studentName: 'Adam Jaziri' },
        { ...LINA, installmentId: 'n7', ...november },
        // On an invoice already: it makes none.
        { ...NOUR, ...november },
      ]);
      await rowOf(/Adam/);
      await user.click(screen.getByRole('checkbox', { name: 'Tout sélectionner' }));
      await user.click(screen.getByRole('button', { name: 'Facturer' }));

      const dialog = within(await screen.findByRole('dialog'));
      expect(dialog.getByText('Facturer 4 échéances ?')).toBeInTheDocument();
      // The spaces of an amount do not break: any will do.
      expect(dialog.getByText(/factures/).textContent?.replace(/\s/g, ' ')).toBe(
        `3 factures, une par ${pupil} et par date d'échéance, 260,500 TND en tout. ` +
          'Les parents les voient dans leur application.',
      );
    },
  );

  it('is invoiced with the others, without those that were already', async () => {
    const { sent, user } = open(() => [LINA, LINA_NEXT, NOUR], {
      [`POST ${INVOICE}`]: () => ({ invoices: 1, installments: 1, amount: 80, skipped: 1 }),
    });
    await rowOf(/Nour/);
    await user.click(screen.getByRole('checkbox', { name: 'Tout sélectionner' }));
    expect(screen.getByText('3 sélectionnés')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Facturer' }));
    expect(await screen.findByText('Facturer 2 échéances ?')).toBeInTheDocument();
    await confirm(user, 'Facturer');

    expect(await news()).toEqual([
      '1 facture créée.',
      '1 échéance était déjà facturée, payée ou retirée.',
    ]);
    expect(sentTo(sent, INVOICE)).toEqual([{ installmentIds: ['n1', 'n2'] }]);
    expect(screen.queryByText(/sélectionné/)).toBeNull();
  });

  it('cannot be invoiced twice', async () => {
    const { user } = open(() => [NOUR]);
    await rowOf(/Nour/);
    expect(screen.queryByRole('button', { name: /^Facturer/ })).toBeNull();

    await user.click(
      screen.getByRole('checkbox', { name: 'Sélectionner Nour Trabelsi, Scolarité, Tranche 1' }),
    );

    expect(screen.getByRole('button', { name: 'Facturer' })).toBeDisabled();
  });

  it('is still to be invoiced after a failure, and the question stays', async () => {
    const { user } = open(() => [LINA], {
      [`POST ${INVOICE}`]: () => refuseWith(503, 'UNAVAILABLE'),
    });
    await user.click(await screen.findByRole('button', { name: /^Facturer/ }));
    await confirm(user, 'Facturer');

    await waitFor(() => expect(said()).toHaveLength(1));
    expect(said()[0]).toMatch(/^Rien n'est facturé\. /);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});

describe('Parents to remind', () => {
  const NONE: Reminders['skipped'] = {
    recentlyReminded: 0,
    withoutParent: 0,
    notDue: 0,
    left: 0,
  };
  async function remind(answer: Reminders | ReturnType<typeof refuseWith>) {
    const school = open(() => [LINA, LINA_NEXT, NOUR], { [`POST ${REMIND}`]: () => answer });
    const { user } = school;
    await rowOf(/Nour/);
    await user.click(screen.getByRole('checkbox', { name: 'Tout sélectionner' }));
    await user.click(screen.getByRole('button', { name: 'Relancer les parents' }));
    // Two pupils: three instalments are not three messages.
    expect(await screen.findByText('Relancer les parents de 2 élèves ?')).toBeInTheDocument();
    await confirm(user, 'Relancer les parents');
    return school;
  }

  it('are told once per pupil, and the page never says that a message has arrived', async () => {
    const { sent } = await remind({ sent: 2, withoutPhone: 1, outOfReach: 0, skipped: NONE });

    expect(await news()).toEqual([
      "Rappels en cours d'envoi aux parents de 2 élèves.",
      "Pas de SMS pour 1 d'entre eux : aucun numéro de téléphone n'est connu.",
    ]);
    expect(sentTo(sent, REMIND)).toEqual([{ installmentIds: ['n1', 'n2', 'n3'] }]);
    expect(document.body.textContent).not.toMatch(/envoyés?(?!\p{L})/u);
  });

  it('are not all reached: the direction reads whom to tell itself', async () => {
    await remind({ sent: 2, withoutPhone: 0, outOfReach: 1, skipped: NONE });

    expect(await news()).toEqual([
      "Rappels en cours d'envoi aux parents de 2 élèves.",
      "Rien n'arrive aux parents de l'un d'entre eux, ni SMS, ni e-mail, ni notification : ils ne verront ce rappel qu'en ouvrant Klasso. Prévenez-les vous-même.",
    ]);
  });

  it('are not all written to: the page says who was left out, and why', async () => {
    await remind({
      sent: 0,
      withoutPhone: 0,
      outOfReach: 0,
      skipped: { ...NONE, recentlyReminded: 1, withoutParent: 1 },
    });

    expect(await news()).toEqual([
      "Aucun rappel n'est parti.",
      '1 élève : un rappel est déjà parti il y a moins de 24 heures.',
      "1 élève : aucun parent n'a de compte. Rattachez-en un depuis sa fiche.",
    ]);
  });

  it('are left alone when all is paid by then: the empty list does not hide the answer', async () => {
    let unpaid = [LINA];
    const { user } = open(() => unpaid, {
      [`POST ${REMIND}`]: () => {
        unpaid = [];
        return { sent: 0, withoutPhone: 0, outOfReach: 0, skipped: { ...NONE, notDue: 1 } };
      },
    });
    await user.click(await screen.findByRole('checkbox', { name: /Lina/ }));
    await user.click(screen.getByRole('button', { name: 'Relancer les parents' }));
    await confirm(user, 'Relancer les parents');

    expect(await news()).toEqual([
      "Aucun rappel n'est parti.",
      "1 élève : plus rien n'est en retard.",
    ]);
    expect(screen.getByText('Aucune échéance en retard')).toBeInTheDocument();
  });

  it('are not reminded when the API does not answer: the question stays', async () => {
    await remind(refuseWith(503, 'UNAVAILABLE'));

    await waitFor(() => expect(said()).toHaveLength(1));
    expect(said()[0]).toMatch(/^Aucun rappel n'est parti\. /);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});

describe('What is selected', () => {
  const many = Array.from({ length: 60 }, (_, i) => ({
    ...LINA,
    installmentId: `n${i}`,
    studentName: `Élève ${i + 1}`,
  }));

  it('is the whole list, the other pages too', async () => {
    const { user } = open(() => many);
    await rowOf(/Élève 1,? /);
    expect(screen.getAllByRole('row')).toHaveLength(51);

    await user.click(screen.getByRole('checkbox', { name: 'Tout sélectionner' }));
    expect(screen.getByText('60 sélectionnés')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Suivant' }));

    expect(screen.getAllByRole('row')).toHaveLength(11);
    expect(screen.getByRole('checkbox', { name: /Élève 60/ })).toBeChecked();
    await user.click(screen.getByRole('checkbox', { name: 'Tout sélectionner' }));
    expect(screen.queryByText(/sélectionnés/)).toBeNull();
  });

  it('leaves the selection with the list', async () => {
    const { user } = open(() => [LINA, NOUR]);
    await rowOf(/Lina/);
    await user.click(screen.getByRole('checkbox', { name: /Lina/ }));
    expect(screen.getByText('1 sélectionné')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'À venir' }));

    await rowOf(/Lina/);
    expect(screen.queryByText('1 sélectionné')).toBeNull();
  });
});
