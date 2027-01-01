import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { goTo } from '@/lib/api/__tests__/fake-address';
import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import {
  fakeSchoolRoutes,
  frenchTab,
  refuseWith,
  type SentRequest,
} from '@/lib/api/__tests__/fake-school-routes';
import type { Payslip } from '@/lib/api/hr';
import { useToastStore } from '@/lib/ui/use-toast';
import HrPage from '../page';
import { allOf, aPayslip, ofRim, peopleRoutes } from './staff-file';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));
vi.mock('next/navigation', () => import('@/lib/api/__tests__/fake-address'));

type Routes = Parameters<typeof fakeSchoolRoutes>[0];

const PATH = '/api/hr/payslips';
const ONE = `${PATH}/payslip-1`;
const ISSUED = { status: 'ISSUED', issuedAt: '2026-11-30T16:00:00.000Z' } as const;
const ADVANCE = { id: 'line-1', label: 'Avance', kind: 'DEDUCTION', amount: '90' } as const;

/** A school with one payslip, that changes as the page asks. */
function school(payslip: Payslip = aPayslip(), routes: Routes = {}): SentRequest[] {
  let current = payslip;
  const become = (change: Partial<Payslip>) => () => (current = { ...current, ...change });
  return fakeSchoolRoutes({
    ...peopleRoutes(),
    [`GET ${PATH}`]: () => allOf(current),
    [`GET ${ONE}`]: () => current,
    [`POST ${ONE}/issue`]: become(ISSUED),
    [`POST ${ONE}/components`]: become({
      components: [ADVANCE],
      totalDeductions: '90',
      netSalary: '1160.5',
    }),
    ...routes,
  });
}

async function openPayslips() {
  const user = userEvent.setup();
  goTo('/fr/hr?tab=payslips');
  render(<HrPage />, { wrapper: frenchTab() });
  await screen.findByRole('table');
  return user;
}

async function openOne() {
  const user = await openPayslips();
  await user.click(screen.getByRole('row', { name: /novembre 2026/i }));
  await inWindow().findByRole('table');
  return user;
}

/** The window in front. */
const inWindow = () => within(screen.getAllByRole('dialog').at(-1)!);
const press = (user: ReturnType<typeof userEvent.setup>, name: string) =>
  user.click(inWindow().getByRole('button', { name }));
const written = (sent: SentRequest[]) =>
  sent
    .filter(({ method }) => method !== 'GET')
    .map(({ method, path, body }) => [method, path, body]);
const toasts = () => useToastStore.getState().toasts.map(({ message }) => message);

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-12-24T09:00:00Z'), toFake: ['Date'] });
  signIn('SCHOOL_ADMIN');
});
afterEach(() => {
  closeSchool();
  useToastStore.setState({ toasts: [] });
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('the payslips', () => {
  it('say whose they are, for which month, to the millime', async () => {
    school(aPayslip({ ...ofRim, ...ISSUED, netSalary: '1160.5' }));
    await openPayslips();

    const row = screen.getByRole('row', { name: /Rim Gharbi/ });
    expect(row).toHaveTextContent('Rim Gharbi (compte désactivé)');
    expect(row).toHaveTextContent('Novembre 2026');
    expect(row).toHaveTextContent(/1\s160,500 TND/);
    expect(row).toHaveTextContent('Émise');
  });

  it('say where each one stands with a shape and a word, never a colour alone', async () => {
    school(aPayslip(ISSUED));
    await openPayslips();

    const chip = within(screen.getByRole('row', { name: /novembre 2026/i })).getByText('Émise');
    expect(chip).toHaveAttribute('data-status', 'positive');
    expect(chip.querySelector('svg')).toBeInTheDocument();
  });

  it('open by a click on their row, which has no « Ouvrir » button', async () => {
    school();
    const user = await openPayslips();

    // A screen reader hears what the row opens: whose payslip, and of which month.
    const row = screen.getByRole('row', { name: /^Ouvrir\s:\sSalma Gharbi, novembre 2026$/ });
    expect(within(row).queryByRole('button')).not.toBeInTheDocument();
    await user.click(row);

    expect(await inWindow().findByText('Salaire de base')).toBeInTheDocument();
  });

  it('open by Enter, once the Tab key has reached their row', async () => {
    school();
    const user = await openPayslips();

    screen.getByRole('row', { name: /novembre 2026/i }).focus();
    await user.keyboard('{Enter}');

    expect(await inWindow().findByText('Salaire de base')).toBeInTheDocument();
  });

  it('are made for a month, for those who left too, while a notice may be paid', async () => {
    const sent = school(aPayslip(), { [`POST ${PATH}`]: () => aPayslip() });
    const user = await openPayslips();

    await user.click(screen.getByRole('button', { name: 'Générer une fiche de paie' }));
    expect(inWindow().getByLabelText('Mois')).toHaveValue('2026-12');
    expect(inWindow().getByLabelText('Mois')).toHaveAttribute('max', '2026-12');
    await waitFor(() =>
      expect(inWindow().getByRole('option', { name: /Salma/ })).toBeInTheDocument(),
    );
    // Rim left on 30 November.
    await user.selectOptions(inWindow().getByLabelText('Employé'), 'rim');
    const changeMonth = async (month: string) => {
      await user.clear(inWindow().getByLabelText('Mois'));
      await user.type(inWindow().getByLabelText('Mois'), month);
    };
    await changeMonth('2027-03');
    expect(inWindow().queryByRole('option', { name: /Rim/ })).not.toBeInTheDocument();
    // Not offered any more, nobody stays chosen unseen.
    expect(inWindow().getByLabelText('Employé')).toHaveValue('');

    await changeMonth('2026-11');
    await user.selectOptions(inWindow().getByLabelText('Employé'), 'rim');
    await press(user, 'Générer');

    await waitFor(() =>
      expect(written(sent)).toEqual([['POST', PATH, { period: '2026-11', userId: 'rim' }]]),
    );
    // What was made opens: there are lines to add before it is issued.
    expect(await inWindow().findByText('Salaire de base')).toBeInTheDocument();
  });

  it('are not made for a month nobody was paid, and the window says why', async () => {
    school(aPayslip(), { [`POST ${PATH}`]: () => refuseWith(400, 'NO_ACTIVE_CONTRACT') });
    const user = await openPayslips();

    await user.click(screen.getByRole('button', { name: 'Générer une fiche de paie' }));
    await waitFor(() =>
      expect(inWindow().getByRole('option', { name: /Salma/ })).toBeInTheDocument(),
    );
    await user.selectOptions(inWindow().getByLabelText('Employé'), 'salma');
    await press(user, 'Générer');

    expect(await inWindow().findByRole('alert')).toHaveTextContent(/Aucun contrat/);
    expect(inWindow().getByLabelText('Employé')).toHaveValue('salma');
  });
});

describe('a draft payslip', () => {
  it('says which days its contract covers, when it is not the whole month', async () => {
    school(aPayslip({ partialMonth: { firstDay: '2026-11-24', lastDay: '2026-11-30' } }));
    await openOne();

    expect(inWindow().getByText(/couvre seulement du 24\/11\/2026 au 30\/11\/2026/)).toBeVisible();
  });

  it('is handed over to somebody who can no longer open it here', async () => {
    school(aPayslip(ofRim));
    const user = await openOne();

    await press(user, 'Émettre');

    expect(inWindow().getByText(/Son compte est fermé : téléchargez la fiche/)).toBeVisible();
  });

  it('is handed over to somebody who never opens Klasso', async () => {
    school(aPayslip({ employeeHasAccess: false }));
    const user = await openOne();

    await press(user, 'Émettre');

    expect(inWindow().getByText(/n'a pas accès à Klasso : téléchargez la fiche/)).toBeVisible();
    expect(inWindow().queryByText(/pourra la lire/)).toBeNull();
  });

  it('says that contributions and tax are not worked out', async () => {
    school();
    await openOne();

    expect(inWindow().getByText(/ne remplace pas la déclaration légale/)).toHaveTextContent(
      /Klasso ne calcule ni les cotisations CNSS ni l'impôt sur le revenu/,
    );
  });

  it('lists what adds to the basic salary, and what is taken from it', async () => {
    const bonus = { id: 'line-2', label: 'Prime', kind: 'EARNING', amount: '50.5' } as const;
    school(aPayslip({ components: [bonus, ADVANCE] }));
    await openOne();

    expect(inWindow().getByRole('row', { name: /^Prime \(gain\)/ })).toHaveTextContent(
      /\+50,500 TND/,
    );
    expect(inWindow().getByRole('row', { name: /^Avance \(retenue\)/ })).toHaveTextContent(
      /-90,000 TND/,
    );
  });

  it('takes a line, and empties the form only once it is recorded', async () => {
    let accept = () => {};
    const sent = school(aPayslip(), {
      [`POST ${ONE}/components`]: () =>
        new Promise((resolve) => {
          accept = () => resolve(aPayslip({ components: [ADVANCE] }));
        }),
    });
    const user = await openOne();

    await user.type(inWindow().getByLabelText('Libellé'), 'Avance');
    await user.selectOptions(inWindow().getByLabelText('Type'), 'Retenue');
    await user.type(inWindow().getByLabelText('Montant (TND)'), '90,125');
    await press(user, 'Ajouter');
    expect(inWindow().getByLabelText('Libellé')).toHaveValue('Avance');
    accept();

    await waitFor(() => expect(inWindow().getByLabelText('Libellé')).toHaveValue(''));
    expect(written(sent)).toEqual([
      ['POST', `${ONE}/components`, { label: 'Avance', kind: 'DEDUCTION', amount: 90.125 }],
    ]);
  });

  it('keeps the line that was refused in the form, with the reason', async () => {
    school(aPayslip(), {
      [`POST ${ONE}/components`]: () => refuseWith(400, 'PAYSLIP_NOT_EDITABLE'),
    });
    const user = await openOne();

    await user.type(inWindow().getByLabelText('Libellé'), 'Avance');
    await user.type(inWindow().getByLabelText('Montant (TND)'), '90');
    await press(user, 'Ajouter');

    expect(await inWindow().findByRole('alert')).toHaveTextContent(/ne peut plus être modifiée/);
    expect(inWindow().getByLabelText('Libellé')).toHaveValue('Avance');
    expect(inWindow().getByLabelText('Montant (TND)')).toHaveValue('90');
  });

  it('warns of a line that is already there', async () => {
    school(aPayslip({ components: [ADVANCE] }));
    const user = await openOne();

    await user.type(inWindow().getByLabelText('Libellé'), 'avance ');
    expect(inWindow().queryByText(/déjà sur cette fiche/)).not.toBeInTheDocument();
    await user.selectOptions(inWindow().getByLabelText('Type'), 'Retenue');

    expect(
      inWindow().getByText('Une retenue « Avance » est déjà sur cette fiche.'),
    ).toBeInTheDocument();
  });

  it('is not issued while the net is negative', async () => {
    school(aPayslip({ components: [ADVANCE], totalDeductions: '1350.5', netSalary: '-100' }));
    await openOne();

    expect(inWindow().getByRole('row', { name: /Net à payer/ })).toHaveTextContent('-100,000 TND');
    expect(inWindow().getByRole('alert')).toHaveTextContent(/retenues dépassent le brut/);
    expect(inWindow().getByRole('button', { name: 'Émettre' })).toBeDisabled();
  });

  it('is issued after a question that names the net', async () => {
    const sent = school();
    const user = await openOne();

    await press(user, 'Émettre');
    expect(screen.getAllByRole('dialog').at(-1)).toHaveAccessibleDescription(/1\s250,500\sTND/);
    expect(written(sent)).toEqual([]);
    await press(user, 'Émettre');

    expect(await inWindow().findByText(/Émise le 30\/11\/2026/)).toBeInTheDocument();
    expect(written(sent)).toEqual([['POST', `${ONE}/issue`, {}]]);
    expect(inWindow().queryByRole('button', { name: 'Ajouter' })).not.toBeInTheDocument();
    expect(inWindow().queryByRole('button', { name: 'Supprimer' })).not.toBeInTheDocument();
  });

  it('is deleted after a question', async () => {
    const sent = school(aPayslip(), { [`DELETE ${ONE}`]: () => null });
    const user = await openOne();

    await press(user, 'Supprimer');
    expect(written(sent)).toEqual([]);
    await press(user, 'Supprimer');

    await waitFor(() => expect(toasts()).toEqual(['Brouillon supprimé.']));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('an issued payslip', () => {
  it('is cancelled with a reason, then replaced', async () => {
    const reason = 'Prime de rentrée oubliée';
    const cancelled = aPayslip({
      ...ISSUED,
      status: 'CANCELLED',
      cancelledVersions: [
        {
          reason,
          issuedAt: ISSUED.issuedAt,
          cancelledAt: '2026-12-02T10:00:00.000Z',
          baseSalary: '1250.5',
          grossSalary: '1250.5',
          totalDeductions: '0',
          netSalary: '1250.5',
        },
      ],
    });
    let current = aPayslip(ISSUED);
    const sent = school(current, {
      [`GET ${ONE}`]: () => current,
      [`POST ${ONE}/cancel`]: () => (current = cancelled),
      [`POST ${PATH}`]: () => (current = { ...cancelled, status: 'DRAFT', issuedAt: null }),
    });
    const user = await openOne();

    await press(user, 'Annuler la fiche');
    expect(screen.getAllByRole('dialog').at(-1)).toHaveAccessibleDescription(/Salma Gharbi lira/);
    await press(user, 'Annuler la fiche');
    expect(await inWindow().findByText('Ce champ est obligatoire.')).toBeInTheDocument();
    await user.type(inWindow().getByLabelText("Motif de l'annulation"), reason);
    await press(user, 'Annuler la fiche');

    expect(await inWindow().findByText(/Annulée le 02\/12\/2026/)).toBeInTheDocument();
    expect(inWindow().getByText(new RegExp(reason))).toBeInTheDocument();
    await press(user, 'Générer une nouvelle fiche');

    expect(await inWindow().findByRole('button', { name: 'Émettre' })).toBeInTheDocument();
    expect(inWindow().getByText(/Remplace la fiche émise le 30\/11\/2026/)).toHaveTextContent(
      reason,
    );
    expect(written(sent)).toEqual([
      ['POST', `${ONE}/cancel`, { reason }],
      ['POST', PATH, { userId: 'salma', period: '2026-11' }],
    ]);
  });

  it('is downloaded, and a failure is said in the window', async () => {
    const save = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    vi.stubGlobal(
      'URL',
      Object.assign(URL, { createObjectURL: () => 'blob:1', revokeObjectURL: () => {} }),
    );
    let answer: unknown = refuseWith(503, 'SERVICE_UNAVAILABLE', 'Réessayez dans un instant.');
    school(aPayslip(ISSUED), { [`GET ${ONE}/pdf`]: () => answer });
    const user = await openOne();

    await press(user, 'Télécharger le PDF');
    expect(await inWindow().findByRole('alert')).toHaveTextContent("Le PDF n'est pas téléchargé.");
    expect(save).not.toHaveBeenCalled();

    answer = '%PDF';
    await press(user, 'Télécharger le PDF');
    await waitFor(() => expect(save).toHaveBeenCalledOnce());
    expect((save.mock.contexts[0] as HTMLAnchorElement).download).toBe(
      'Fiche de paie novembre 2026 Salma Gharbi.pdf',
    );
  });
});
