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
import { useToastStore } from '@/lib/ui/use-toast';
import { aContract, aLeave, aLegalFile, allOf, aPayslip } from '../../hr/__tests__/staff-file';
import OwnFilePage from '../page';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));
vi.mock('next/navigation', () => import('@/lib/api/__tests__/fake-address'));

type Routes = Parameters<typeof fakeSchoolRoutes>[0];

const ISSUED = aPayslip({ status: 'ISSUED', issuedAt: '2026-11-30T16:00:00.000Z' });

/** The API only answers an employee about themselves. */
function school(routes: Routes = {}): SentRequest[] {
  return fakeSchoolRoutes({
    'GET /api/hr/leaves': () => allOf(aLeave()),
    'GET /api/hr/leaves/balance': () => ({
      userId: 'salma',
      year: 2026,
      allowanceDays: 30,
      takenDays: 12,
      remainingDays: 18,
    }),
    'GET /api/hr/payslips': () => allOf(ISSUED),
    'GET /api/hr/payslips/payslip-1': () => ISSUED,
    'GET /api/hr/contracts': () => allOf(aContract()),
    'GET /api/hr/employee-files/salma': () => aLegalFile({ category: null }),
    ...routes,
  });
}

async function open(tab?: string) {
  const user = userEvent.setup();
  goTo(tab ? `/fr/mon-dossier?tab=${tab}` : '/fr/mon-dossier');
  render(<OwnFilePage />, { wrapper: frenchTab() });
  await screen.findByRole('table');
  return user;
}

const inWindow = () => within(screen.getAllByRole('dialog').at(-1)!);
const written = (sent: SentRequest[]) =>
  sent
    .filter(({ method }) => method !== 'GET')
    .map(({ method, path, body }) => [method, path, body]);
const toasts = () => useToastStore.getState().toasts.map(({ message }) => message);

beforeEach(() => signIn('TEACHER', 'salma'));
afterEach(() => {
  closeSchool();
  useToastStore.setState({ toasts: [] });
});

describe('the leave of an employee', () => {
  it('shows the days left, and every answer with its reason', async () => {
    school({
      'GET /api/hr/leaves': () =>
        allOf(
          aLeave(),
          aLeave({ id: 'l2', type: 'UNPAID', status: 'REJECTED', reviewNote: 'Conseil de classe' }),
          aLeave({ id: 'l3', type: 'SICK', status: 'APPROVED' }),
        ),
    });
    await open();

    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Mes congés');
    expect(await screen.findByText(/12 jours pris sur 30, il en reste 18/)).toBeInTheDocument();
    const rows = screen.getAllByRole('row').slice(1);
    expect(rows[0]).toHaveTextContent(/Congé payé.*du 04\/01\/2027 au 06\/01\/2027.*En attente/);
    expect(rows[1]).toHaveTextContent(/Congé sans solde.*Refusé.*Conseil de classe/);
    expect(rows[2]).toHaveTextContent(/Congé maladie.*Approuvé/);
    // Once answered, it is up to the direction.
    expect(screen.getAllByRole('button', { name: /^Annuler la demande/ })).toHaveLength(1);
  });

  it('shows the days left before the first request too', async () => {
    school({ 'GET /api/hr/leaves': () => allOf() });
    render(<OwnFilePage />, { wrapper: frenchTab() });

    expect(await screen.findByText(/pas encore demandé.*il en reste 18/)).toBeInTheDocument();
  });

  it('is asked for by the employee, for themselves', async () => {
    const sent = school({ 'POST /api/hr/leaves': () => aLeave() });
    const user = await open();

    await user.click(screen.getByRole('button', { name: 'Demander un congé' }));
    expect(inWindow().queryByLabelText('Pour')).not.toBeInTheDocument();
    expect(await inWindow().findByText(/il en reste 18/)).toBeInTheDocument();
    await user.selectOptions(inWindow().getByLabelText('Type de congé'), 'Congé maladie');
    await user.type(inWindow().getByLabelText('Début'), '2027-01-04');
    await user.type(inWindow().getByLabelText('Fin'), '2027-01-04');
    await user.type(inWindow().getByLabelText('Motif (facultatif)'), 'Rendez-vous');
    await user.click(inWindow().getByRole('button', { name: 'Envoyer la demande' }));

    await waitFor(() => expect(toasts()).toEqual(['Demande envoyée.']));
    expect(written(sent)).toEqual([
      [
        'POST',
        '/api/hr/leaves',
        { type: 'SICK', startDate: '2027-01-04', endDate: '2027-01-04', reason: 'Rendez-vous' },
      ],
    ]);
  });

  it('can be taken back while nobody has answered, after a question', async () => {
    const sent = school({ 'DELETE /api/hr/leaves/leave-1': () => null });
    const user = await open();

    await user.click(screen.getByRole('button', { name: /^Annuler la demande/ }));
    expect(written(sent)).toEqual([]);
    await user.click(inWindow().getByRole('button', { name: 'Annuler la demande' }));

    await waitFor(() => expect(toasts()).toEqual(['Demande annulée.']));
    expect(written(sent).map(([method, path]) => [method, path])).toEqual([
      ['DELETE', '/api/hr/leaves/leave-1'],
    ]);
  });
});

describe('the payslips of an employee', () => {
  it('are read and downloaded, and nothing else', async () => {
    school();
    const user = await open('payslips');

    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Mes fiches de paie');
    expect(screen.getByRole('row', { name: /novembre 2026/i })).toHaveTextContent(/1\s250,500 TND/);
    await user.click(screen.getByRole('row', { name: /novembre 2026/i }));

    expect(await inWindow().findByText('Émise le 30/11/2026')).toBeInTheDocument();
    expect(inWindow().getByText(/ne remplace pas la déclaration légale/)).toBeInTheDocument();
    const buttons = inWindow()
      .getAllByRole('button')
      .map((button) => button.textContent || button.getAttribute('aria-label'));
    expect(buttons.sort()).toEqual(['Fermer la fenêtre', 'Télécharger le PDF']);
  });

  it('open by Enter on their row, and say where they stand with a shape and a word', async () => {
    school();
    const user = await open('payslips');

    // A screen reader hears what the row opens.
    const row = screen.getByRole('row', { name: /^Ouvrir\s:\snovembre 2026$/ });
    const chip = within(row).getByText('Émise');
    expect(chip).toHaveAttribute('data-status', 'positive');
    expect(chip.querySelector('svg')).toBeInTheDocument();
    expect(within(row).queryByRole('button')).not.toBeInTheDocument();
    row.focus();
    await user.keyboard('{Enter}');

    expect(await inWindow().findByText('Émise le 30/11/2026')).toBeInTheDocument();
  });

  it('say why one was cancelled', async () => {
    const cancelled = aPayslip({
      status: 'CANCELLED',
      cancelledVersions: [
        {
          reason: 'Prime oubliée',
          issuedAt: '2026-11-30T16:00:00.000Z',
          cancelledAt: '2026-12-02T10:00:00.000Z',
          baseSalary: '1250.5',
          grossSalary: '1250.5',
          totalDeductions: '0',
          netSalary: '1250.5',
        },
      ],
    });
    school({
      'GET /api/hr/payslips': () => allOf(cancelled),
      'GET /api/hr/payslips/payslip-1': () => cancelled,
    });
    const user = await open('payslips');

    expect(screen.getByRole('row', { name: /novembre 2026/i })).toHaveTextContent('Annulée');
    await user.click(screen.getByRole('row', { name: /novembre 2026/i }));

    expect(
      await inWindow().findByText(/Annulée le 02\/12\/2026. Motif : Prime oubliée/),
    ).toBeVisible();
    expect(inWindow().queryByRole('button', { name: /Générer/ })).not.toBeInTheDocument();
  });
});

describe('the contract of an employee', () => {
  it('is shown as the direction recorded it', async () => {
    signIn('STAFF', 'salma');
    school();
    await open('contract');

    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Mon contrat');
    const row = screen.getByRole('row', { name: /CDI/ });
    expect(row).toHaveTextContent(/1\s250,500 TND/);
    expect(row).toHaveTextContent('01/09/2026');
    expect(row).toHaveTextContent('30 heures');
    expect(row).toHaveTextContent('En cours');
  });

  it('gives the salary of today, and since when', async () => {
    const salarySteps = [{ id: 's1', effectiveOn: '2026-10-01', baseSalary: '1300' }];
    school({ 'GET /api/hr/contracts': () => allOf(aContract({ salarySteps })) });
    await open('contract');

    const row = screen.getByRole('row', { name: /CDI/ });
    expect(row).toHaveTextContent(/1\s300,000 TND\s?depuis le 01\/10\/2026/);
    expect(row).not.toHaveTextContent(/1\s250,500/);
  });

  it('is over once its term has come, though nobody closed it', async () => {
    const term = { startDate: '2025-09-01T00:00:00.000Z', endDate: '2026-06-30T00:00:00.000Z' };
    school({ 'GET /api/hr/contracts': () => allOf(aContract({ type: 'CDD', ...term })) });
    await open('contract');

    expect(screen.getByRole('row', { name: /CDD/ })).toHaveTextContent('Terminé');
  });

  it('says why it has a term, not what the direction has left to write', async () => {
    const term = { type: 'CDD', endDate: '2027-06-30T00:00:00.000Z' } as const;
    school({
      'GET /api/hr/contracts': () =>
        allOf(
          aContract({ ...term, fixedTermReason: 'SEASONAL' }),
          aContract({ ...term, id: 'c2' }),
        ),
    });
    await open('contract');

    expect(screen.getByText(/Travail saisonnier/)).toBeVisible();
    expect(screen.queryByText(/À compléter/)).not.toBeInTheDocument();
  });

  it('says that it could not be read, and tries again', async () => {
    let answer: unknown = refuseWith(503, 'SERVICE_UNAVAILABLE');
    school({ 'GET /api/hr/contracts': () => answer });
    const user = userEvent.setup();
    goTo('/fr/mon-dossier?tab=contract');
    render(<OwnFilePage />, { wrapper: frenchTab() });

    expect(await screen.findByText('Impossible de charger votre contrat.')).toBeInTheDocument();
    answer = allOf(aContract());
    await user.click(screen.getByRole('button', { name: 'Réessayer' }));

    expect(await screen.findByRole('row', { name: /CDI/ })).toBeInTheDocument();
  });
});

it('sends the direction to the file of the staff', () => {
  signIn('SCHOOL_ADMIN');
  const sent = school();
  render(<OwnFilePage />, { wrapper: frenchTab() });

  expect(screen.getByRole('link', { name: 'Contrats, congés et paie' })).toHaveAttribute(
    'href',
    '/hr',
  );
  expect(sent).toEqual([]);
});

describe('my legal file', () => {
  it('shows what the school recorded, without a way to change it', async () => {
    const sent = school();
    goTo('/fr/mon-dossier?tab=file');
    render(<OwnFilePage />, { wrapper: frenchTab() });

    const work = within(await screen.findByRole('region', { name: 'Emploi' }));
    expect(work.getByText('01/09/2024')).toBeInTheDocument();
    expect(work.getByText('Catégorie professionnelle').nextSibling).toHaveTextContent(
      'Non précisé',
    );
    const identity = screen.getByRole('region', { name: 'Identité' });
    expect(identity).toHaveTextContent('Nom sur la carte CNSSSalma Gharbi');
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(written(sent)).toEqual([]);
  });
});
