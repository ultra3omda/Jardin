import { SafeAreaProvider } from 'react-native-safe-area-context';

import ClassesScreen from '@/app/(app)/classes/index';
import { router } from '@/lib/test-utils/expo-router-mock';
import { fakeSchoolApi, signIn } from './support/fake-school-api';
import { buttonNames, close, open, press, RENDER_TIMEOUT_MS, texts } from './support/screen';
import { itIs } from './support/today';

jest.setTimeout(RENDER_TIMEOUT_MS);

jest.mock('expo-router', () => jest.requireActual<object>('@/lib/test-utils/expo-router-mock'));

const PHONE = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, right: 0, bottom: 34, left: 0 },
};

const schoolClass = (id: string, name: string, schoolYear: string) => ({
  id,
  name,
  level: 'CP',
  schoolYear,
  studentCount: 20,
});

/** The staff reads the roll calls that the others take. */
const ROLL_CALL = {
  TEACHER: "Faire l'appel de",
  SCHOOL_ADMIN: "Faire l'appel de",
  STAFF: "Voir l'appel de",
};

/**
 * The roll calls offered, one per card. A card is one button made of several components, one
 * inside the other, that all take the press: they follow each other under the same name. Two
 * cards never do, since no two classes of these tests have the same name.
 */
const rollCalls = () =>
  buttonNames()
    .filter((name) => name.includes("l'appel"))
    .filter((name, place, names) => name !== names[place - 1]);

beforeEach(() => itIs('2027-01-05T09:00:00Z'));
afterEach(async () => {
  await close();
  jest.useRealTimers();
});

describe('The classes', () => {
  it.each([
    ['TEACHER', 'Mes classes', 'Vos classes assignées', 'true'],
    ['SCHOOL_ADMIN', 'Classes', 'Toutes les classes', null],
    ['STAFF', 'Classes', 'Toutes les classes', null],
  ] as const)('are for %s « %s »', async (role, title, which, mine) => {
    signIn(role);
    const asked: (string | null)[] = [];
    fakeSchoolApi({
      'GET /api/classes': ({ searchParams }) => {
        asked.push(searchParams.get('mine'));
        return { items: [schoolClass('now', 'CP-A', '2026-2027')], total: 1 };
      },
    });
    await open(
      <SafeAreaProvider initialMetrics={PHONE}>
        <ClassesScreen />
      </SafeAreaProvider>,
    );

    expect(texts()).toEqual(expect.arrayContaining([title, which]));
    expect(asked).toEqual([mine]);
  });

  it('let the staff read the roll call, and offer nothing of the marks', async () => {
    signIn('STAFF');
    fakeSchoolApi({
      'GET /api/classes': () => ({ items: [schoolClass('now', 'CP-A', '2026-2027')], total: 1 }),
    });
    await open(
      <SafeAreaProvider initialMetrics={PHONE}>
        <ClassesScreen />
      </SafeAreaProvider>,
    );

    // The way back is one button, made of two components that both take the press.
    expect([...new Set(buttonNames())]).toEqual(['Retour', "Voir l'appel de CP-A"]);
    expect(texts()).toContain("Voir l'appel");
  });
});

describe.each(['TEACHER', 'SCHOOL_ADMIN', 'STAFF'] as const)('Classes of a %s', (role) => {
  it('are those of the school year in progress, and of another one on demand', async () => {
    signIn(role);
    const classes = [
      schoolClass('now', 'CP-A', '2026-2027'),
      schoolClass('old', 'CP-B', '2025-2026'),
    ];
    const [thisYear, lastYear] = [`${ROLL_CALL[role]} CP-A`, `${ROLL_CALL[role]} CP-B`];
    fakeSchoolApi({ 'GET /api/classes': () => ({ items: classes, total: 2 }) });
    await open(
      <SafeAreaProvider initialMetrics={PHONE}>
        <ClassesScreen />
      </SafeAreaProvider>,
    );

    expect(rollCalls()).toEqual([thisYear]);
    await press(thisYear);
    expect(router.push).toHaveBeenLastCalledWith(
      expect.objectContaining({ params: { id: 'now' } }),
    );

    await press('Année scolaire. 2026-2027');
    await press('2025-2026');
    expect(rollCalls()).toEqual([lastYear]);
    await press(lastYear);
    expect(router.push).toHaveBeenLastCalledWith(
      expect.objectContaining({ params: { id: 'old' } }),
    );
  });
});
