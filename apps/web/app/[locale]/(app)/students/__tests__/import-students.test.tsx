import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import {
  fakeSchoolRoutes,
  frenchTab,
  refuseWith,
  type SentRequest,
} from '@/lib/api/__tests__/fake-school-routes';
import type { BulkImportResponse, ImportedRow } from '@/lib/api/students';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import * as files from '@/lib/ui/save-file';
import { BulkImportForm } from '../bulk-import/bulk-import-form';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

const NEW: ImportedRow = { row: 2, name: 'Lina Ben Ali', verdict: 'new', messages: [] };
const WITHOUT_ACCOUNT: ImportedRow = {
  row: 3,
  name: 'Élyes Zouari',
  verdict: 'new',
  messages: ['Aucun compte parent avec cette adresse : il sera lié à la création du compte'],
};
const KNOWN: ImportedRow = { row: 4, name: 'Nour Mansour', verdict: 'known', messages: [] };
const WRONG: ImportedRow = {
  row: 5,
  name: 'Adam Gharbi',
  verdict: 'error',
  messages: ['Classe « CP Z » introuvable'],
};

/** The report the API makes of these lines. */
function reportOf(rows: ImportedRow[], ignoredColumns: string[] = []): BulkImportResponse {
  const errors = rows
    .filter((r) => r.verdict === 'error')
    .map(({ row, messages }) => ({ row, message: messages.join(' ; ') }));
  const count = (verdict: string) => rows.filter((r) => r.verdict === verdict).length;
  return {
    dryRun: true,
    imported: 0,
    valid: count('new'),
    known: count('known'),
    errors,
    rows,
    ignoredColumns,
  };
}

function school(answer: (request: SentRequest) => unknown) {
  return fakeSchoolRoutes({ 'POST /api/students/bulk-import': answer });
}

const imports = (rows: ImportedRow[], ignoredColumns?: string[]) =>
  school(({ query }) => {
    const report = reportOf(rows, ignoredColumns);
    return query.get('dryRun') === 'true'
      ? report
      : { ...report, dryRun: false, imported: report.valid };
  });

const file = (name = 'eleves.csv') => new File(['Prénom;Nom'], name, { type: 'text/csv' });
const dryRuns = (sent: SentRequest[]) => sent.map((r) => r.query.get('dryRun'));

async function choose(chosen = file()) {
  const user = userEvent.setup();
  render(<BulkImportForm />, { wrapper: frenchTab() });
  await user.upload(screen.getByLabelText(/Choisir le fichier/), chosen);
  return user;
}

beforeEach(() => signIn('SCHOOL_ADMIN'));
afterEach(() => {
  closeSchool();
  vi.restoreAllMocks();
});

describe('Importing pupils', () => {
  it('gives a verdict on every line before anything is written, those to correct first', async () => {
    const sent = imports([NEW, WITHOUT_ACCOUNT, KNOWN, WRONG]);
    await choose();

    const [, ...lines] = within(await screen.findByRole('table')).getAllByRole('row');
    expect(lines.map((line) => line.textContent)).toEqual([
      expect.stringMatching(/^5.*Adam Gharbi.*À corriger.*« CP Z » introuvable/),
      expect.stringMatching(/^3.*Élyes Zouari.*Nouveau.*Aucun compte parent/),
      expect.stringMatching(/^2.*Lina Ben Ali.*Nouveau/),
      expect.stringMatching(/^4.*Nour Mansour.*Déjà inscrit/),
    ]);
    expect(dryRuns(sent)).toEqual(['true']);
    expect((sent[0]?.body as FormData).get('file')).toMatchObject({ name: 'eleves.csv' });
  });

  it('marks a line to correct as asking for an action, and one with a remark as to be read', async () => {
    imports([NEW, WITHOUT_ACCOUNT, WRONG]);
    await choose();
    const table = within(await screen.findByRole('table'));

    expect(table.getByText('À corriger')).toHaveAttribute('data-status', 'negative');
    const [withRemark, plain] = table.getAllByText('Nouveau');
    expect(withRemark).toHaveAttribute('data-status', 'info');
    expect(plain).not.toHaveAttribute('data-status');
  });

  it('says which of its three steps the import is at', async () => {
    imports([NEW]);
    const user = await choose();
    const steps = () =>
      within(screen.getByRole('list', { name: "Étapes de l'import" }))
        .getAllByRole('listitem')
        .map((step) => [step.textContent, step.getAttribute('aria-current')]);

    await screen.findByRole('table');
    expect(screen.getByText('Étape 2 sur 3')).toBeInTheDocument();
    expect(steps()).toEqual([
      ['Choisir le fichier', null],
      ['Vérifier', 'step'],
      ['Confirmer', null],
    ]);

    await user.click(screen.getByRole('button', { name: /^Importer/ }));
    expect(await screen.findByText('Étape 3 sur 3')).toBeInTheDocument();
  });

  it('does not offer to import as long as a line is wrong', async () => {
    imports([NEW, WRONG]);
    await choose();

    expect(await screen.findByText(/1 ligne à corriger/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Importer/ })).not.toBeInTheDocument();
  });

  it('imports once the direction has read the verdicts', async () => {
    const sent = imports([NEW, WITHOUT_ACCOUNT, KNOWN]);
    const user = await choose();

    await user.click(await screen.findByRole('button', { name: 'Importer 2 élèves' }));

    expect(await screen.findByText(/2 élèves importés/)).toBeInTheDocument();
    expect(dryRuns(sent)).toEqual(['true', 'false']);
    expect(screen.getByRole('link', { name: 'Voir la liste' })).toHaveAttribute(
      'href',
      '/students',
    );
    expect(screen.queryByRole('button', { name: /^Importer/ })).not.toBeInTheDocument();
  });

  it('shows the lines that became wrong between the check and the import', async () => {
    school(({ query }) =>
      query.get('dryRun') === 'true'
        ? reportOf([NEW])
        : { ...reportOf([{ ...WRONG, row: 2 }]), dryRun: false },
    );
    const user = await choose();

    await user.click(await screen.findByRole('button', { name: 'Importer 1 élève' }));

    expect(await screen.findByText(/1 ligne à corriger/)).toBeInTheDocument();
    expect(screen.queryByText(/importé/)).not.toBeInTheDocument();
  });

  it('says that a file already imported changes nothing', async () => {
    imports([KNOWN]);
    await choose();

    expect(await screen.findByText(/Tous ces élèves sont déjà inscrits/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Importer/ })).not.toBeInTheDocument();
  });

  it('names the columns it did not read', async () => {
    imports([NEW], ['Téléphone', 'Remarque']);
    await choose();

    expect(await screen.findByText(/Téléphone, Remarque/)).toBeInTheDocument();
  });

  it('says what is wrong with a file it cannot read', async () => {
    school(() =>
      refuseWith(400, 'IMPORT_COLUMNS_MISSING', 'Colonnes introuvables : Date de naissance.'),
    );
    await choose();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Colonnes introuvables : Date de naissance.',
    );
  });

  it('forgets the verdicts of the file before', async () => {
    let answers = 0;
    school(() => (answers++ === 0 ? reportOf([WRONG]) : new Promise(() => {})));
    const user = await choose();
    await screen.findByText(/1 ligne à corriger/);

    await user.upload(screen.getByLabelText(/Choisir le fichier/), file('corrige.csv'));

    await waitFor(() => expect(screen.queryByRole('table')).not.toBeInTheDocument());
    expect(screen.getByRole('status')).toHaveTextContent('Lecture du fichier corrige.csv');
  });

  it('accepts the Excel file itself', async () => {
    const sent = imports([NEW]);
    await choose(new File(['PK'], 'eleves.xlsx'));

    await waitFor(() => expect(sent).toHaveLength(1));
  });

  it('gives the model of the API, in the language of the page', async () => {
    const save = vi.spyOn(files, 'saveFile').mockImplementation(() => undefined);
    const sent = fakeSchoolRoutes({ 'GET /api/imports/students/template': () => 'x' });
    const user = userEvent.setup();
    render(<BulkImportForm />, { wrapper: frenchTab() });

    await user.click(screen.getByRole('button', { name: 'Modèle Excel' }));

    await waitFor(() => expect(save).toHaveBeenCalledOnce());
    expect(save.mock.calls[0]?.[1]).toBe('Modèle - Élèves.xlsx');
    expect(sent[0]?.query.toString()).toBe('format=xlsx&locale=fr');
  });

  it('asks for the verdicts in the language of the page', async () => {
    const sent = imports([NEW]);
    const user = userEvent.setup();
    renderScreen(<BulkImportForm />, 'ar');

    const [chooser] = Array.from(document.querySelectorAll('input[type="file"]'));
    await user.upload(chooser as HTMLElement, file());

    await waitFor(() => expect(sent.map(({ query }) => query.get('locale'))).toEqual(['ar']));
  });
});
