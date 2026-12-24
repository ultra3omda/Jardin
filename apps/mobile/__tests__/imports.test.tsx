/** Lists sent as files: only from a browser, a phone having nothing to choose a file with yet. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import { Platform } from 'react-native';

import ManageImportsScreen from '@/app/(app)/manage/imports';
import type { ImportResult } from '@/lib/api/imports';
import { goBack, navigation } from '@/lib/test-utils/exits';
import { json, silence, type ApiCall } from '@/lib/test-utils/fake-api';
import { latinWordsOn } from '@/lib/test-utils/latin-words';
import {
  DIRECTION,
  backToFrench,
  openFor,
  outOfReach,
  withNothing,
  type Routes,
} from './support/in-language';

const LISTS = 'GET /api/imports/entities';
const PARENTS = 'POST /api/imports/parents';
const DIETS = 'POST /api/imports/meal-plans';

const aReport = (overrides: Partial<ImportResult> = {}): ImportResult => ({
  entity: 'parents',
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
const SCHOOL: Routes = {
  [LISTS]: () =>
    json(200, [
      { id: 'parents', label: 'Parents', maxRows: 2000 },
      { id: 'meal-plans', label: 'Cantine', maxRows: 1000 },
    ]),
  [PARENTS]: () => json(200, aReport()),
};

const link = { href: '', download: '', click: jest.fn() };
const saved: Blob[] = [];

/** The little of a browser that this page uses: a file chooser, and links that save. */
function installBrowser() {
  const chooser = {
    files: [new File(['x'], 'liste.xlsx')],
    onchange: null as (() => void) | null,
    click: () => chooser.onchange?.(),
  };
  Object.assign(globalThis, {
    document: {
      createElement: (tag: string) => (tag === 'input' ? chooser : link),
      // React Native listens to it to know whether there is a mouse.
      addEventListener: () => undefined,
    },
  });
  jest.replaceProperty(Platform, 'OS', 'web');
  jest.spyOn(URL, 'createObjectURL').mockImplementation((content) => {
    saved.push(content as Blob);
    return 'blob:file';
  });
}

const open = (routes: Routes = {}, language = 'fr') =>
  openFor({ language, user: DIRECTION }, <ManageImportsScreen />, { ...SCHOOL, ...routes });

/** Opens the page and chooses a file for the first list. */
async function send(routes: Routes = {}) {
  const screen = await open(routes);
  await screen.press('Choisir le fichier');
  return screen;
}

beforeEach(() => {
  navigation.dispatch.mockClear();
  navigation.isFocused.mockReturnValue(true);
  saved.length = 0;
  link.click.mockClear();
  installBrowser();
});
afterEach(async () => {
  await backToFrench();
  jest.restoreAllMocks();
  Reflect.deleteProperty(globalThis, 'document');
});

describe('the import of a list', () => {
  it('checks the file as soon as it is chosen, and says what it would do', async () => {
    const asked: ApiCall[] = [];
    const screen = await send({
      [PARENTS]: (call) => {
        asked.push(call);
        return json(
          200,
          aReport({
            total: 5,
            valid: 5,
            notices: [{ row: 4, message: 'Son prénom va changer.' }],
            ignoredColumns: ['Remarque'],
          }),
        );
      },
    });

    expect(screen.byRole('header', '2 lignes à importer, 3 déjà enregistrées')).toBeTruthy();
    expect(screen.shows('Ligne 4')).toBe(true);
    expect(screen.shows('Son prénom va changer.')).toBe(true);
    expect(screen.shows('laissées de côté : Remarque.')).toBe(true);
    expect(asked.map(({ query }) => query)).toEqual([{ dryRun: 'true', locale: 'fr' }]);
  });

  it('does not offer to import while a line is wrong, and shows those lines first', async () => {
    const screen = await send({
      [PARENTS]: () =>
        json(
          200,
          aReport({
            valid: 1,
            toImport: 1,
            errors: [{ row: 3, message: 'Nom : à remplir' }],
            notices: [{ row: 2, message: 'Son prénom va changer.' }],
          }),
        ),
    });

    const texts = screen.texts();
    expect(texts.indexOf('Nom : à remplir')).toBeLessThan(texts.indexOf('Son prénom va changer.'));
    expect(texts.indexOf('Nom : à remplir')).toBeGreaterThan(-1);
    expect(screen.shows('À corriger')).toBe(true);
    expect(screen.allByRole('button', 'Importer 1 ligne')).toHaveLength(0);
  });

  it('imports once the report has been read, and gives the passwords of the new accounts', async () => {
    const account = {
      email: 'lina@ecole.example',
      firstName: 'Lina',
      lastName: 'Ben Ali',
      tempPassword: 'abc-def',
    };
    const screen = await send({
      [PARENTS]: ({ query }) =>
        json(
          200,
          query.dryRun === 'true'
            ? aReport()
            : aReport({
                dryRun: false,
                imported: 1,
                skipped: [{ row: 3, message: 'sami@ecole.example a déjà un compte.' }],
                accounts: [account],
              }),
        ),
    });

    await screen.press('Importer 2 lignes');

    expect(screen.byRole('header', '1 ligne importée')).toBeTruthy();
    expect(screen.shows('sami@ecole.example a déjà un compte.')).toBe(true);
    expect(screen.byRole('header', 'Mots de passe temporaires')).toBeTruthy();
    expect(screen.shows('abc-def')).toBe(true);
    expect(screen.allByRole('button', 'Importer 2 lignes')).toHaveLength(0);

    await screen.press('Télécharger ces mots de passe');

    expect(link.download).toBe('Comptes - Parents.csv');
    expect(await saved[0]?.text()).toContain('Lina;Ben Ali;lina@ecole.example;abc-def');
  });

  describe('left with what it will not show again', () => {
    const ACCOUNT = {
      email: 'a@b.example',
      firstName: 'A',
      lastName: 'B',
      tempPassword: 'abc-def',
    };
    const DONE = aReport({ dryRun: false, imported: 1, accounts: [ACCOUNT] });
    const answering = (answer: () => ReturnType<typeof silence>): Routes => ({
      [PARENTS]: ({ query }) => (query.dryRun === 'true' ? json(200, aReport()) : answer()),
    });

    it.each([
      ['the passwords of the new accounts', () => Promise.resolve(json(200, DONE))],
      ['an import that is not over', silence],
    ])('stays behind the page that is opened, with %s', async (_what, answer) => {
      navigation.isFocused.mockReturnValue(false);
      const screen = await send(answering(answer));
      await screen.press('Importer 2 lignes');

      await screen.run(goBack);

      expect(navigation.dispatch).not.toHaveBeenCalled();
    });

    it('closes without a question when it is left by its arrow: it has said what is lost', async () => {
      const screen = await send(answering(() => Promise.resolve(json(200, DONE))));
      await screen.press('Importer 2 lignes');

      await screen.run(goBack);

      expect(navigation.dispatch).toHaveBeenCalledTimes(1);
    });
  });

  it('gives a model of the chosen list', async () => {
    const asked: ApiCall[] = [];
    const screen = await open({
      'GET /api/imports/meal-plans/template': (call) => {
        asked.push(call);
        return new Response('PK');
      },
    });
    await screen.press('Liste à importer. Parents');
    await screen.press('Cantine', 'radio');

    await screen.press('Modèle Excel');

    expect(asked.map(({ query }) => query)).toEqual([{ format: 'xlsx', locale: 'fr' }]);
    expect(link.download).toBe('Modèle - Cantine.xlsx');
    expect(link.click).toHaveBeenCalledTimes(1);
  });

  it('says why a file is refused, then takes another one', async () => {
    let isRepaired = false;
    const screen = await send({
      [PARENTS]: () =>
        isRepaired
          ? json(200, aReport())
          : json(400, { code: 'EMPTY_FILE', message: 'Ce fichier ne contient aucune ligne.' }),
    });
    expect(screen.byRole('alert', 'Ce fichier ne contient aucune ligne.')).toBeTruthy();

    isRepaired = true;
    await screen.press('Choisir le fichier');

    expect(screen.allByRole('alert')).toHaveLength(0);
    expect(screen.byRole('button', 'Importer 2 lignes')).toBeTruthy();
  });

  it('forgets the file when another list is chosen: it was not checked for that one', async () => {
    const screen = await send({ [DIETS]: () => json(200, aReport({ entity: 'meal-plans' })) });
    expect(screen.shows("jusqu'à 2\u202f000 lignes")).toBe(true);

    await screen.press('Liste à importer. Parents');
    await screen.press('Cantine', 'radio');

    expect(screen.allByRole('button', 'Importer 2 lignes')).toHaveLength(0);
    expect(screen.shows("jusqu'à 1\u202f000 lignes")).toBe(true);
  });

  it('says so when the lists could not be loaded, and tries again', async () => {
    let isDown = true;
    const screen = await open({
      [LISTS]: (call, nth) => (isDown ? json(429, {}) : (SCHOOL[LISTS]?.(call, nth) as Response)),
    });
    expect(screen.allByRole('button', 'Choisir le fichier')).toHaveLength(0);

    isDown = false;
    await screen.press('Réessayer');

    expect(screen.byRole('button', 'Choisir le fichier')).toBeTruthy();
  });

  it('says where to go on a phone, which cannot send a file yet', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    const screen = await open();

    expect(screen.shows('sur un ordinateur')).toBe(true);
    expect(screen.allByRole('button')).toHaveLength(0);
  });
});

describe('the import of a list, in Arabic', () => {
  const ARABIC: Routes = {
    [LISTS]: () => json(200, [{ id: 'parents', label: 'الأولياء', maxRows: 2000 }]),
    [PARENTS]: ({ query }) =>
      json(
        200,
        aReport({
          valid: 3,
          dryRun: query.dryRun === 'true',
          imported: query.dryRun === 'true' ? 0 : 2,
          ignoredColumns: ['الهاتف'],
          notices: [{ row: 2, message: 'سيتغيّر الاسم' }],
          skipped: [{ row: 3, message: 'له حساب من قبل' }],
          accounts:
            query.dryRun === 'true'
              ? undefined
              : [{ email: 'a@b.c', firstName: 'لينا', lastName: 'بن علي', tempPassword: '1a-2b' }],
        }),
      ),
  };

  it('is written in Arabic up to the passwords of the new accounts', async () => {
    const screen = await open(ARABIC, 'ar');
    expect(latinWordsOn(screen)).toEqual([]);

    await screen.press('اختيار الملف');
    expect(latinWordsOn(screen)).toEqual([]);

    await screen.press('استيراد سطرين');
    expect(screen.shows('1a-2b')).toBe(true);
    expect(latinWordsOn(screen)).toEqual([]);
  });

  it.each([
    ['without any list', withNothing(ARABIC)],
    ['out of reach', outOfReach(ARABIC)],
  ])('is written in Arabic %s', async (_case, routes) => {
    const screen = await open(routes, 'ar');

    expect(screen.texts()).not.toEqual([]);
    expect(latinWordsOn(screen)).toEqual([]);
  });

  it('is written in Arabic on a phone', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    const screen = await open(ARABIC, 'ar');

    expect(latinWordsOn(screen)).toEqual([]);
  });
});
