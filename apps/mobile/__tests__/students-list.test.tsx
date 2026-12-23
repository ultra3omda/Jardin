import { SafeAreaProvider } from 'react-native-safe-area-context';

import StudentsListScreen from '@/app/(app)/students/index';
import {
  fakeSchoolApi,
  LARGE_SCHOOL,
  pupilRoutes,
  refuse,
  signIn,
} from './support/fake-school-api';
import { close, open, press, RENDER_TIMEOUT_MS, texts, type } from './support/screen';

jest.setTimeout(RENDER_TIMEOUT_MS);

// Navigation needs a running app; the list only builds links with it.
jest.mock('expo-router', () => ({
  Link: ({ children }: { children: unknown }) => children,
  router: { push: jest.fn() },
}));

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

beforeEach(() => signIn('SCHOOL_ADMIN'));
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

    expect(texts()).toEqual(expect.arrayContaining(['1 élève sur 600', 'Zouari Ali', 'CM2-B']));
    expect(calls).toHaveLength(1);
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
    expect(texts()).toContain('Zouari Ali');
  });
});
