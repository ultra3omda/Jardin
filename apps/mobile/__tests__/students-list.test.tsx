import { router } from 'expo-router';
import { cloneElement, type ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import StudentsListScreen from '@/app/(app)/students/index';
import {
  fakeSchoolApi,
  LARGE_SCHOOL,
  pupil,
  pupilRoutes,
  refuse,
  signIn,
} from './support/fake-school-api';
import {
  buttonNames,
  close,
  open,
  press,
  RENDER_TIMEOUT_MS,
  texts,
  touch,
  type,
} from './support/screen';

jest.setTimeout(RENDER_TIMEOUT_MS);

// Navigation needs a running app. As on a phone, a link gives its press to the element it
// holds: nothing happens when that element does not answer to touches.
jest.mock('expo-router', () => {
  const push = jest.fn();
  return {
    Link: ({ href, children }: { href: unknown; children: MockPressable }) =>
      mockWithPress(children, () => push(href)),
    router: { push },
    // The bar that leads back, for those whose bar of tabs does not hold the pupils.
    Stack: jest.requireActual('@/lib/test-utils/expo-router-mock').Stack,
  };
});

type MockPressable = ReactElement<{ onPress?: () => void }>;
const mockWithPress = (child: MockPressable, onPress: () => void) =>
  cloneElement(child, { onPress });

const PHONE = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, right: 0, bottom: 34, left: 0 },
};

function openList(): Promise<void> {
  return open(
    <SafeAreaProvider initialMetrics={PHONE}>
      <StudentsListScreen />
    </SafeAreaProvider>,
  );
}

beforeEach(() => {
  signIn('SCHOOL_ADMIN');
  jest.mocked(router.push).mockClear();
});
afterEach(close);

describe('List of pupils', () => {
  it('counts the whole school, not a first page', async () => {
    fakeSchoolApi(pupilRoutes(LARGE_SCHOOL));
    await openList();

    expect(texts()).toContain('600 élèves');
  });

  it('finds a pupil as it is typed, without one request per letter', async () => {
    const calls = fakeSchoolApi(pupilRoutes(LARGE_SCHOOL));
    await openList();

    for (const typed of ['a', 'al', 'ali', 'ali zou']) await type('Rechercher un élève', typed);

    expect(texts()).toEqual(expect.arrayContaining(['1 élève sur 600', 'Ali Zouari', 'CM2-B']));
    expect(calls).toHaveLength(1);
  });

  it('opens the file of the pupil that is touched', async () => {
    fakeSchoolApi(pupilRoutes(LARGE_SCHOOL.slice(-1)));
    await openList();

    await touch('Ali Zouari, CM2-B');

    expect(router.push).toHaveBeenCalledWith({
      pathname: '/(app)/students/[id]',
      params: { id: 'zouari' },
    });
  });

  it('opens the file of their child for a parent', async () => {
    signIn('PARENT');
    fakeSchoolApi({
      'GET /api/students/my-children': () => [
        { id: 'zouari', firstName: 'Ali', lastName: 'Zouari', classId: 'c', className: 'CM2-B' },
      ],
    });
    await openList();

    await touch('Ali Zouari, CM2-B');

    expect(router.push).toHaveBeenCalledTimes(1);
  });

  it('reports a failure and loads the list on retry', async () => {
    let isDown = true;
    fakeSchoolApi({
      'GET /api/students/directory': () =>
        isDown ? refuse(503) : { items: LARGE_SCHOOL.slice(-1), total: 1 },
    });
    await openList();
    expect(texts()).toContain('Impossible de charger les élèves.');

    isDown = false;
    await press('Réessayer');
    expect(texts()).toContain('Ali Zouari');
  });
});

describe('A list with nobody to show', () => {
  it('offers to clear a search that finds nothing', async () => {
    fakeSchoolApi(pupilRoutes(LARGE_SCHOOL.slice(-1)));
    await openList();
    await type('Rechercher un élève', 'karim');
    expect(texts()).toContain('Aucun résultat pour « karim »');

    await press('Effacer la recherche');

    expect(texts()).toContain('Ali Zouari');
    expect(buttonNames()).not.toContain('Effacer la recherche');
  });

  it('shows the direction of a school without a pupil how to fill it', async () => {
    fakeSchoolApi(pupilRoutes([]));
    await openList();
    expect(texts()).toEqual(
      expect.arrayContaining(['Aucun élève', 'Importez votre liste, ou ajoutez le premier.']),
    );
    expect(buttonNames()).toContain('Ajouter un élève');

    await press('Importer un fichier');

    expect(router.push).toHaveBeenCalledWith('/(app)/manage/imports');
  });

  it.each(['TEACHER', 'STAFF'] as const)('offers a %s nothing they cannot do', async (role) => {
    signIn(role);
    fakeSchoolApi(pupilRoutes([]));
    await openList();

    expect(texts()).toContain('Aucun élève');
    expect(texts()).not.toContain('Importez votre liste, ou ajoutez le premier.');
    expect(buttonNames()).not.toContain('Importer un fichier');
  });
});

describe('Children of a parent', () => {
  it('are asked for again after a failure', async () => {
    signIn('PARENT');
    let isDown = true;
    fakeSchoolApi({
      'GET /api/students/my-children': () =>
        isDown
          ? refuse(503)
          : [{ id: 'z', firstName: 'Ali', lastName: 'Zouari', classId: null, className: null }],
    });
    await openList();
    expect(texts()).toContain('Impossible de charger vos enfants.');
    expect(texts().join('\n')).not.toContain('Aucun enfant');

    isDown = false;
    await press('Réessayer');
    expect(texts()).toEqual(expect.arrayContaining(['Ali Zouari', 'Sans classe']));
  });
});

describe('Archived pupils', () => {
  const archived = (id: string, lastName: string) => ({
    ...pupil(id, 'Ali', lastName),
    class: { id: 'class-CP-A', name: 'CP-A', level: 'CP' },
    archivedAt: '2027-01-05T09:00:00.000Z',
  });

  /** The archive, given by pages of 100 pupils like the real API. */
  function schoolWithArchive(pupils: object[]) {
    return fakeSchoolApi({
      ...pupilRoutes([pupil('p1', 'Lina', 'Trabelsi')]),
      'GET /api/students': ({ searchParams }) => {
        if (searchParams.get('status') !== 'ARCHIVED') return refuse(400);
        const [page, pageSize] = ['page', 'pageSize'].map((name) => Number(searchParams.get(name)));
        const start = (page! - 1) * pageSize!;
        return { items: pupils.slice(start, start + pageSize!), total: pupils.length };
      },
    });
  }

  it('are shown to the direction on demand, apart from the others', async () => {
    const calls = schoolWithArchive([archived('a1', 'Zouari')]);
    await openList();
    expect(calls.map(({ route }) => route)).toEqual(['GET /api/students/directory']);

    await press('Archivés');

    expect(texts()).toEqual(expect.arrayContaining(['Ali Zouari', '1 élève']));
    expect(texts()).not.toContain('Lina Trabelsi');
    await touch('Ali Zouari, CP-A');
    expect(router.push).toHaveBeenCalledWith({
      pathname: '/(app)/students/[id]',
      params: { id: 'a1' },
    });
  });

  it('are all there, beyond the first hundred, and can be searched', async () => {
    const many = Array.from({ length: 150 }, (_, i) => archived(`a${i}`, `Ben ${1000 + i}`));
    schoolWithArchive([...many, archived('last', 'Zouari')]);
    await openList();

    await press('Archivés');
    await type('Rechercher un élève', 'zou');

    expect(texts()).toEqual(expect.arrayContaining(['1 élève sur 151', 'Ali Zouari']));
  });

  it('are said to be none when there is none', async () => {
    schoolWithArchive([]);
    await openList();

    await press('Archivés');

    expect(texts()).toContain('Aucun élève archivé');
  });

  it.each(['TEACHER', 'STAFF'] as const)('are not offered to a %s', async (role) => {
    signIn(role);
    schoolWithArchive([]);
    await openList();

    expect(buttonNames()).not.toContain('Archivés');
  });
});
