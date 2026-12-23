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

const rollCalls = () => buttonNames().filter((name) => name.startsWith("Faire l'appel"));

beforeEach(() => itIs('2027-01-05T09:00:00Z'));
afterEach(async () => {
  await close();
  jest.useRealTimers();
});

describe('Classes of the children of a parent', () => {
  it('say which term the average is from, in French numbers', async () => {
    signIn('PARENT');
    const child = (studentId: string, average: number | null) => ({
      studentId,
      childName: 'Lina Gharbi',
      className: 'CP-A',
      period: { id: 't1', name: 'Trimestre 1', schoolYear: '2026-2027' },
      subjects: [],
      average,
    });
    fakeSchoolApi({ 'GET /api/evaluations/my-grades': () => [child('a', 14.5), child('b', null)] });
    await open(
      <SafeAreaProvider initialMetrics={PHONE}>
        <ClassesScreen />
      </SafeAreaProvider>,
    );

    expect(texts().filter((text) => text === 'Lina Gharbi')).toHaveLength(2);
    expect(texts()).toContain('Moyenne Trimestre 1 : 14,50/20');
    expect(texts().join(' ')).not.toMatch(/14\.5|null/);
  });
});

describe.each(['TEACHER', 'SCHOOL_ADMIN'] as const)('Classes of a %s', (role) => {
  it('are those of the school year in progress, and of another one on demand', async () => {
    signIn(role);
    const classes = [
      schoolClass('now', 'CP-A', '2026-2027'),
      schoolClass('old', 'CP-A', '2025-2026'),
    ];
    fakeSchoolApi({ 'GET /api/classes': () => ({ items: classes, total: 2 }) });
    await open(
      <SafeAreaProvider initialMetrics={PHONE}>
        <ClassesScreen />
      </SafeAreaProvider>,
    );

    expect(rollCalls()).toHaveLength(1);
    await press("Faire l'appel de CP-A");
    expect(router.push).toHaveBeenLastCalledWith(
      expect.objectContaining({ params: { id: 'now' } }),
    );

    await press('Année scolaire. 2026-2027');
    await press('2025-2026');
    expect(rollCalls()).toHaveLength(1);
    await press("Faire l'appel de CP-A");
    expect(router.push).toHaveBeenLastCalledWith(
      expect.objectContaining({ params: { id: 'old' } }),
    );
  });
});
