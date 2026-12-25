/** A fee taken back from a pupil: what the window says before, and what the page says after. */
import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { closeSchool } from '@/lib/api/__tests__/fake-school-api';
import { refuseWith } from '@/lib/api/__tests__/fake-school-routes';
import type { FeeInvoices } from '@/lib/api/fee-invoices';
import type { FeeTakenBack } from '@/lib/api/fees';
import { useToastStore } from '@/lib/ui/use-toast';

import {
  ask,
  INVOICED,
  invoice,
  onInvoices,
  open,
  OWED,
  said,
  saidIn,
  type Sent,
  writes,
} from './assigned-fees';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

const CANCEL = 'POST /api/billing/fee-assignments/a1/cancel';
const READ = 'GET /api/billing/fee-assignments/a1/invoices';
const TAKE_BACK = 'Retirer le frais';

const outcome = (changes: Partial<FeeTakenBack> = {}): FeeTakenBack => ({
  invoices: 0,
  leftToInvoice: 0,
  lateToInvoice: 0,
  ...changes,
});
const answersTo = (sent: Sent) =>
  sent.filter(({ path }) => path.endsWith('/a1/cancel')).map(({ body }) => body);
const readingsOfInvoices = (sent: Sent) =>
  sent.filter(({ path }) => path.endsWith('/a1/invoices')).length;
const isClosed = () => waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

afterEach(() => {
  closeSchool();
  useToastStore.getState().clear();
});

describe('A fee that is not invoiced', () => {
  it('leaves the pupil, once the question is answered', async () => {
    let owed = [OWED];
    const { user, sent } = open(() => owed, {
      [CANCEL]: () => {
        owed = [];
        return outcome();
      },
    });
    const dialog = await ask(user, TAKE_BACK);
    expect(dialog.getByText('Retirer « Scolarité » à Lina Ben Ali ?')).toBeInTheDocument();
    expect(saidIn(dialog)).toBe(
      'Les échéances sont annulées : la famille ne doit plus rien pour ce frais.',
    );

    await user.click(dialog.getByRole('button', { name: TAKE_BACK }));

    await waitFor(() => expect(said()).toEqual(['Frais retiré.']));
    expect(writes(sent)).toEqual([CANCEL]);
    expect(answersTo(sent)).toEqual([{ withInvoices: false }]);
    // Its line already says that it is on no invoice.
    expect(readingsOfInvoices(sent)).toBe(0);
    await isClosed();
    expect(screen.queryByRole('row', { name: /Lina/ })).toBeNull();
  });

  it('is asked about again, with the invoice that a colleague has just made', async () => {
    const { user, sent } = open(() => [OWED], {
      [READ]: () => onInvoices(),
      [CANCEL]: ({ body }) =>
        (body as { withInvoices: boolean }).withInvoices
          ? outcome({ invoices: 1 })
          : refuseWith(409, 'FEE_ASSIGNMENT_INVOICED', { invoiceIds: ['i1'] }),
    });
    const dialog = await ask(user, TAKE_BACK);
    await user.click(dialog.getByRole('button', { name: TAKE_BACK }));

    const both = await dialog.findByRole('button', {
      name: 'Annuler la facture et retirer le frais',
    });
    expect(saidIn(dialog)).toMatch(/^La famille a une facture pour ce frais/);
    expect(dialog.getByRole('alert')).toHaveTextContent(
      "Le frais n'est pas retiré. La famille vient de recevoir une facture pour ce frais. Relisez ce qui sera annulé avant de confirmer.",
    );
    await user.click(both);

    await waitFor(() => expect(said()).toEqual(['Frais retiré. Une facture annulée.']));
    expect(answersTo(sent)).toEqual([{ withInvoices: false }, { withInvoices: true }]);
  });
});

describe('A fee that is on invoices', () => {
  const three = [invoice(1), invoice(2), invoice(3)];
  const said3 = 'La famille a 3 factures pour ce frais : elles sont annulées aussi.';
  const questions: [string, Partial<FeeInvoices>, string, string][] = [
    [
      'one invoice, and nobody to tell',
      {},
      'La famille a une facture pour ce frais : elle est annulée aussi.',
      'Annuler la facture et retirer le frais',
    ],
    [
      'several invoices, which the parents read about',
      { invoices: three, parentsTold: true },
      `${said3} Les parents qui ont un compte le lisent dans leurs notifications.`,
      'Annuler les 3 factures et retirer le frais',
    ],
    [
      'another fee on them',
      { invoices: three, otherFees: [{ feeName: 'Cantine', amount: 900 }] },
      `${said3} Elles contiennent aussi Cantine (900,000 TND), qui restera à facturer de nouveau depuis « Impayés ».`,
      'Annuler les 3 factures et retirer le frais',
    ],
    [
      'other fees on it',
      {
        otherFees: [
          { feeName: 'Cantine', amount: 30 },
          { feeName: 'Transport', amount: 45.5 },
        ],
      },
      'La famille a une facture pour ce frais : elle est annulée aussi. Elle contient aussi Cantine (30,000 TND) et Transport (45,500 TND), qui resteront à facturer de nouveau depuis « Impayés ».',
      'Annuler la facture et retirer le frais',
    ],
  ];

  it.each(questions)('says what goes with it: %s', async (_what, read, sentence, button) => {
    const { user } = open(() => [INVOICED], { [READ]: () => onInvoices(read) });
    const dialog = await ask(user, TAKE_BACK);

    expect(await dialog.findByRole('button', { name: button })).toBeEnabled();
    expect(saidIn(dialog)).toBe(sentence);
  });

  it('goes with them, in one request, and the page says how many', async () => {
    const { user, sent } = open(() => [INVOICED], {
      [READ]: () => onInvoices({ invoices: three }),
      [CANCEL]: () => outcome({ invoices: 3 }),
    });
    const dialog = await ask(user, TAKE_BACK);

    await user.dblClick(await dialog.findByRole('button', { name: /^Annuler les 3 factures/ }));

    await waitFor(() => expect(said()).toEqual(['Frais retiré. 3 factures annulées.']));
    // The invoices never go without the fee, and a double click asks once.
    expect(writes(sent)).toEqual([CANCEL]);
    expect(answersTo(sent)).toEqual([{ withInvoices: true }]);
    await isClosed();
    // Read again now, they would be those of a fee that is no longer there.
    expect(readingsOfInvoices(sent)).toBe(1);
  });

  it('is only asked about once they are read', async () => {
    let answer: (reading: unknown) => void = () => undefined;
    const { user } = open(() => [INVOICED], {
      [READ]: () => new Promise((resolve) => (answer = resolve)),
    });
    const dialog = await ask(user, TAKE_BACK);
    expect(saidIn(dialog)).toBe('Chargement…');
    expect(dialog.getAllByRole('button').map(({ textContent }) => textContent)).toEqual(['Retour']);

    answer(refuseWith(403, 'FORBIDDEN'));
    await user.click(await dialog.findByRole('button', { name: 'Réessayer' }));
    expect(dialog.queryByRole('button', { name: /retirer le frais$/ })).toBeNull();

    answer(onInvoices());
    expect(await dialog.findByRole('button', { name: /retirer le frais$/ })).toBeEnabled();
  });

  // « Annuler » beside « Annuler la facture » : which of the two takes nothing back?
  it('is given up with « Retour », and read anew the next time', async () => {
    let invoices = three;
    const { user, sent } = open(() => [INVOICED], { [READ]: () => onInvoices({ invoices }) });
    const first = await ask(user, TAKE_BACK);
    await first.findByRole('button', { name: /^Annuler les 3 factures/ });
    expect(first.queryByRole('button', { name: 'Annuler' })).toBeNull();
    await user.click(first.getByRole('button', { name: 'Retour' }));
    await isClosed();

    invoices = [invoice(1)];
    const second = await ask(user, TAKE_BACK);

    // Not what was read before: something may have been cancelled or paid since.
    expect(second.queryByRole('button', { name: /^Annuler les 3 factures/ })).toBeNull();
    expect(await second.findByRole('button', { name: /^Annuler la facture/ })).toBeEnabled();
    expect(writes(sent)).toEqual([]);
  });
});

describe('What its invoices asked for besides', () => {
  // As the page of unpaid instalments reads its address: on this pupil, on the tab where they are.
  const LATE = ['Voir les échéances en retard', '/frais/impayes?student=s1'];
  const UPCOMING = ['Voir les échéances à venir', '/frais/impayes?student=s1&when=upcoming'];

  const RESULT = { name: 'Résultat' };

  /** Asks, then confirms once the invoices are read. */
  async function confirm(user: ReturnType<typeof open>['user'], whose?: string) {
    const dialog = await ask(user, TAKE_BACK, whose);
    await user.click(await dialog.findByRole('button', { name: /retirer le frais$/ }));
    await isClosed();
  }

  async function takeBack(left: Partial<FeeTakenBack>, read: Partial<FeeInvoices> = {}) {
    let owed = [INVOICED];
    const school = open(() => owed, {
      [READ]: () => onInvoices(read),
      [CANCEL]: () => {
        owed = [];
        return outcome({ invoices: 3, ...left });
      },
    });
    await confirm(school.user);
    return school;
  }

  it.each([
    ['to come', 0, [UPCOMING]],
    ['overdue', 900, [LATE]],
    ['of both kinds', 300, [LATE, UPCOMING]],
  ])('is left to invoice: %s', async (_when, lateToInvoice, ways) => {
    await takeBack({ leftToInvoice: 900, lateToInvoice });

    const box = screen.getByRole('status', RESULT);
    expect(box).toHaveTextContent(
      'Frais « Scolarité » retiré à Lina Ben Ali. 3 factures annulées. Il reste 900,000 TND à facturer.',
    );
    const links = within(box).getAllByRole('link');
    expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual(ways);
    // It was the last line of the list, whose place is taken by an empty page.
    expect(screen.getByText('Aucun frais affecté')).toBeInTheDocument();
    expect(box).toHaveFocus();
    expect(said()).toEqual([]);
  });

  it('is said of each pupil until that message is closed, whatever is taken back next', async () => {
    const [SAMI, NOUR] = ['Sami Trabelsi', 'Nour Haddad'];
    // Nothing is left of what Sami held.
    const left: Record<string, number> = { a1: 900, a2: 0, a3: 45.5 };
    let owed = [
      INVOICED,
      { ...INVOICED, id: 'a2', studentId: 's2', studentName: SAMI },
      { ...INVOICED, id: 'a3', studentId: 's3', studentName: NOUR },
    ];
    const routes = Object.entries(left).flatMap(([id, leftToInvoice]) => [
      [`GET /api/billing/fee-assignments/${id}/invoices`, () => onInvoices()],
      [
        `POST /api/billing/fee-assignments/${id}/cancel`,
        () => {
          owed = owed.filter((assignment) => assignment.id !== id);
          return outcome({ invoices: 1, leftToInvoice });
        },
      ],
    ]);
    const { user } = open(() => owed, Object.fromEntries(routes));
    for (const whose of [INVOICED.studentName, SAMI, NOUR]) await confirm(user, whose);

    // The last one first: it has the focus.
    const [ofNour, ofLina, ...others] = screen.getAllByRole('status', RESULT);
    expect(others).toEqual([]);
    expect(ofNour).toHaveTextContent(/à Nour Haddad\. .+ Il reste 45,500\sTND à facturer\./);
    expect(ofNour).toHaveFocus();
    expect(ofLina).toHaveTextContent(/à Lina Ben Ali\. .+ Il reste 900,000\sTND à facturer\./);
    expect(said()).toEqual(['Frais retiré. Une facture annulée.']);

    await user.click(within(ofNour!).getByRole('button', { name: 'Fermer le message' }));
    expect(screen.getAllByRole('status', RESULT)).toEqual([ofLina]);
    await user.click(within(ofLina!).getByRole('button', { name: 'Fermer le message' }));
    expect(screen.queryByRole('status', RESULT)).toBeNull();
  });

  // A browser sends a request again by itself when the line drops: the second finds nothing to do.
  describe('when the only answer is that of a second request', () => {
    const DONE_ALREADY = { invoices: 0 };

    it('is what the window had announced', async () => {
      const otherFees = [
        { feeName: 'Cantine', amount: 900 },
        { feeName: 'Transport', amount: 45.5 },
      ];
      await takeBack(DONE_ALREADY, { invoices: [invoice(1), invoice(2)], otherFees });

      const box = screen.getByRole('status', RESULT);
      expect(box).toHaveTextContent(
        'Frais « Scolarité » retiré à Lina Ben Ali. 2 factures annulées. Il reste 945,500 TND à facturer.',
      );
      // Which part of it is late was not in the window.
      expect(
        within(box)
          .getAllByRole('link')
          .map(({ textContent }) => textContent),
      ).toEqual([LATE[0], UPCOMING[0]]);
      expect(said()).toEqual([]);
    });

    it('is nothing when the window announced nothing, but its invoices are still told', async () => {
      await takeBack(DONE_ALREADY, { invoices: [invoice(1), invoice(2)] });

      expect(said()).toEqual(['Frais retiré. 2 factures annulées.']);
      expect(screen.queryByRole('status', RESULT)).toBeNull();
    });
  });
});
