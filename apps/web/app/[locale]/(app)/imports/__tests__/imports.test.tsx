import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Toaster } from '@/components/ui/toaster';
import type { ImportResult } from '@/lib/api/imports';
import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import {
  fakeSchoolRoutes,
  frenchTab,
  refuseWith,
  type SentRequest,
} from '@/lib/api/__tests__/fake-school-routes';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import * as csv from '@/lib/ui/export-csv';
import * as files from '@/lib/ui/save-file';

import ImportsPage from '../page';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

const ENTITIES = [
  { id: 'parents', label: 'Parents', maxRows: 2000 },
  { id: 'meal-plans', label: 'Cantine (régimes et allergies)', maxRows: 1000 },
];

/** What the API says of a file with nothing special in it. */
const aReport = (overrides: Partial<ImportResult> = {}): ImportResult => ({
  entity: 'meal-plans',
  dryRun: true,
  total: 2,
  valid: 2,
  toImport: 2,
  imported: 0,
  errors: [],
  notices: [],
  ignoredColumns: [],
  ...overrides,
});

const DIETS = 'POST /api/imports/meal-plans';
const PARENTS = 'POST /api/imports/parents';

type Routes = Parameters<typeof fakeSchoolRoutes>[0];

function openPage(routes: Routes = {}) {
  const sent = fakeSchoolRoutes({ 'GET /api/imports/entities': () => ENTITIES, ...routes });
  const user = userEvent.setup();
  render(<ImportsPage />, { wrapper: frenchTab() });
  return { sent, user };
}

const file = (name = 'liste.xlsx') => new File(['x'], name);
const dryRuns = (sent: SentRequest[]) =>
  sent.filter(({ method }) => method === 'POST').map(({ query }) => query.get('dryRun'));

/** Chooses the kind of list, then the file. */
async function send(routes: Routes, list = 'meal-plans') {
  const opened = openPage(routes);
  await opened.user.selectOptions(await screen.findByLabelText('Liste à importer'), list);
  await opened.user.upload(screen.getByLabelText('Choisir le fichier'), file());
  return opened;
}

beforeEach(() => signIn('SCHOOL_ADMIN'));
afterEach(() => {
  closeSchool();
  vi.restoreAllMocks();
});

describe('Importing a list', () => {
  it('checks the file as soon as it is chosen, and says what it would do', async () => {
    const { sent } = await send({
      [DIETS]: () =>
        aReport({
          total: 5,
          valid: 5,
          toImport: 2,
          notices: [{ row: 4, message: 'Allergies : « Arachides » sera effacé.' }],
          ignoredColumns: ['Remarque'],
        }),
    });

    expect(await screen.findByRole('heading', { name: /2 lignes à importer/ })).toHaveTextContent(
      '2 lignes à importer, 3 déjà enregistrées',
    );
    expect(screen.getByRole('row', { name: /^4 .*« Arachides » sera effacé/ })).toBeInTheDocument();
    expect(screen.getByText(/laissées de côté : Remarque/)).toBeInTheDocument();
    expect(dryRuns(sent)).toEqual(['true']);
  });

  it('does not offer to import while a line is wrong, and shows those lines first', async () => {
    await send({
      [DIETS]: () =>
        aReport({
          valid: 1,
          toImport: 1,
          errors: [{ row: 3, message: 'Régime : à remplir' }],
          notices: [{ row: 2, message: 'Allergies : « Lait » sera ajouté.' }],
        }),
    });

    const [, ...lines] = within(await screen.findByRole('table')).getAllByRole('row');
    expect(lines.map((line) => line.textContent)).toEqual([
      '3À corrigerRégime : à remplir',
      '2À savoirAllergies : « Lait » sera ajouté.',
    ]);
    expect(screen.getByRole('heading', { name: /1 ligne à corriger/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Importer/ })).not.toBeInTheDocument();
  });

  it('imports once the person has read the report', async () => {
    const { sent, user } = await send({
      [DIETS]: ({ query }) =>
        query.get('dryRun') === 'true' ? aReport() : aReport({ dryRun: false, imported: 2 }),
    });

    await user.click(await screen.findByRole('button', { name: 'Importer 2 lignes' }));

    expect(await screen.findByRole('heading', { name: '2 lignes importées' })).toBeInTheDocument();
    expect(dryRuns(sent)).toEqual(['true', 'false']);
    expect(screen.queryByRole('button', { name: /^Importer/ })).not.toBeInTheDocument();
  });

  it('keeps the passwords on the screen when the lists cannot be read again', async () => {
    let reads = 0;
    const { user } = await send(
      {
        'GET /api/imports/entities': () => {
          reads += 1;
          return reads === 1 ? ENTITIES : refuseWith(503, 'DOWN');
        },
        [PARENTS]: ({ query }) =>
          query.get('dryRun') === 'true'
            ? aReport({ entity: 'parents' })
            : aReport({
                entity: 'parents',
                dryRun: false,
                imported: 1,
                accounts: [
                  {
                    firstName: 'Nour',
                    lastName: 'Ayari',
                    email: 'nour@example.tn',
                    tempPassword: 'x7-K2',
                  },
                ],
              }),
      },
      'parents',
    );

    // Every screen is read again once the accounts are open; the API is being restarted.
    await user.click(await screen.findByRole('button', { name: 'Importer 2 lignes' }));
    expect(await screen.findByText('x7-K2')).toBeInTheDocument();
    await waitFor(() => expect(reads).toBe(2));
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(screen.getByText('x7-K2')).toBeInTheDocument();
  });

  it('says that there is nothing to import when the school has it all', async () => {
    await send({ [DIETS]: () => aReport({ toImport: 0 }) });

    expect(await screen.findByText(/rien à importer/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Importer/ })).not.toBeInTheDocument();
  });

  it('asks for every remark in the language of the page', async () => {
    const sent = fakeSchoolRoutes({
      'GET /api/imports/entities': () => ENTITIES,
      [PARENTS]: () => aReport({ entity: 'parents' }),
    });
    const user = userEvent.setup();
    renderScreen(<ImportsPage />, 'es');

    await screen.findByRole('combobox');
    const [chooser] = Array.from(document.querySelectorAll('input[type="file"]'));
    await user.upload(chooser as HTMLElement, file());

    await waitFor(() => expect(dryRuns(sent)).toEqual(['true']));
    expect(sent.map(({ query }) => query.get('locale'))).toEqual(['es', 'es']);
  });

  it('gives a model of the chosen list, named after it', async () => {
    const save = vi.spyOn(files, 'saveFile').mockImplementation(() => undefined);
    const { sent, user } = openPage({ 'GET /api/imports/meal-plans/template': () => 'x' });
    await user.selectOptions(await screen.findByLabelText('Liste à importer'), 'meal-plans');

    await user.click(screen.getByRole('button', { name: 'Modèle Excel' }));
    await user.click(screen.getByRole('button', { name: 'Modèle CSV' }));

    await waitFor(() => expect(save).toHaveBeenCalledTimes(2));
    expect(save.mock.calls.map(([, name]) => name)).toEqual([
      'Modèle - Cantine (régimes et allergies).xlsx',
      'Modèle - Cantine (régimes et allergies).csv',
    ]);
    const models = sent.filter(({ path }) => path.endsWith('/template'));
    expect(models.map(({ query }) => query.toString())).toEqual([
      'format=xlsx&locale=fr',
      'format=csv&locale=fr',
    ]);
  });

  it('says so when the model could not be downloaded', async () => {
    const { user } = openPage({
      'GET /api/imports/parents/template': () => refuseWith(503, 'DOWN'),
    });

    render(<Toaster />);
    await user.click(await screen.findByRole('button', { name: 'Modèle Excel' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/réessayez/i);
  });

  it('shows once how the new people sign in, and who was left aside', async () => {
    const save = vi.spyOn(csv, 'downloadCsv').mockImplementation(() => undefined);
    const report = {
      entity: 'parents',
      total: 3,
      valid: 3,
      toImport: 1,
      skipped: [
        { row: 3, message: 'sami@ecole.example a déjà un compte (enseignant).' },
        { row: 4, message: 'lina@ecole.example est déjà sur une autre ligne.' },
      ],
    } satisfies Partial<ImportResult>;
    const { user } = await send(
      {
        [PARENTS]: ({ query }) =>
          query.get('dryRun') === 'true'
            ? aReport(report)
            : aReport({
                ...report,
                dryRun: false,
                imported: 1,
                accounts: [
                  {
                    email: 'lina@ecole.example',
                    firstName: 'Lina',
                    lastName: 'Ben Ali',
                    tempPassword: 'abc-def',
                  },
                ],
              }),
      },
      'parents',
    );

    expect(
      await screen.findByRole('row', { name: /^3 Laissée de côté sami@ecole.*enseignant/ }),
    ).toBeVisible();
    expect(screen.getByRole('row', { name: /^4 .*lina@ecole.*une autre ligne/ })).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Importer 1 ligne' }));

    const accounts = await screen.findByRole('table', { name: 'Mots de passe temporaires' });
    expect(within(accounts).getByRole('row', { name: /Lina Ben Ali.*abc-def/ })).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Télécharger ces mots de passe' }));
    expect(save).toHaveBeenCalledWith('Comptes - Parents.csv', expect.stringContaining('abc-def'));
  });

  it('says what to do about a file it cannot read, then takes another one', async () => {
    let isRepaired = false;
    const { user } = await send({
      [DIETS]: () =>
        isRepaired
          ? aReport()
          : refuseWith(400, 'IMPORT_CELLS_IN_ERROR', 'Des cellules sont en erreur : B7.'),
    });
    expect(await screen.findByRole('alert')).toHaveTextContent('Des cellules sont en erreur : B7.');

    isRepaired = true;
    await user.upload(screen.getByLabelText('Choisir le fichier'), file());

    expect(await screen.findByRole('button', { name: 'Importer 2 lignes' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('says how many lines a file of this list may hold', async () => {
    const { user } = openPage();
    const list = await screen.findByLabelText('Liste à importer');

    await user.selectOptions(list, 'parents');
    expect(screen.getByText(/jusqu'à 2\s000 lignes/)).toBeInTheDocument();

    await user.selectOptions(list, 'meal-plans');
    expect(screen.getByText(/jusqu'à 1\s000 lignes/)).toBeInTheDocument();
  });

  it('says to wait when another file is being read', async () => {
    await send({ [DIETS]: () => refuseWith(503, 'IMPORT_BUSY') });

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Un autre fichier est en cours de lecture. Réessayez dans une minute.',
    );
  });

  it('forgets the file when another list is chosen: it was not checked for that one', async () => {
    const { user } = await send({ [DIETS]: () => aReport() });
    await screen.findByRole('button', { name: 'Importer 2 lignes' });

    await user.selectOptions(screen.getByLabelText('Liste à importer'), 'parents');

    expect(screen.queryByRole('button', { name: /^Importer/ })).not.toBeInTheDocument();
  });

  it('lets nobody leave the list while accounts are being opened: their passwords come once', async () => {
    const { user } = await send(
      {
        [PARENTS]: ({ query }) =>
          query.get('dryRun') === 'true' ? aReport({ entity: 'parents' }) : new Promise(() => {}),
      },
      'parents',
    );

    await user.click(await screen.findByRole('button', { name: 'Importer 2 lignes' }));

    expect(await screen.findByRole('button', { name: 'Import en cours…' })).toBeDisabled();
    expect(screen.getByLabelText('Liste à importer')).toBeDisabled();
    expect(screen.getByLabelText('Choisir le fichier')).toBeDisabled();
  });

  it('says so when the lists could not be read, and tries again', async () => {
    let isUp = false;
    const { user } = openPage({
      'GET /api/imports/entities': () => (isUp ? ENTITIES : refuseWith(503, 'DOWN')),
    });

    isUp = true;
    await user.click(await screen.findByRole('button', { name: /Réessayer/ }));

    expect(await screen.findByLabelText('Liste à importer')).toBeInTheDocument();
  });
});

describe('Somebody who may import nothing', () => {
  it('is told so, and is offered no file to choose', async () => {
    openPage({ 'GET /api/imports/entities': () => [] });

    expect(
      await screen.findByRole('status', { name: 'Votre compte ne peut importer aucune liste.' }),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText('Choisir le fichier')).not.toBeInTheDocument();
  });
});
