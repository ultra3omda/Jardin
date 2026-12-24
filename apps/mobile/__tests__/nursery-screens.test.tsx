/** A nursery has children in groups, and neither marks nor homework: its screens offer none. */
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

import ClassesScreen from '@/app/(app)/classes/index';
import StudentDetailScreen from '@/app/(app)/students/[id]';
import { visit } from '@/lib/test-utils/expo-router-mock';
import { fakeSchoolApi, signIn } from './support/fake-school-api';
import { buttonNames, close, open, RENDER_TIMEOUT_MS, texts } from './support/screen';

jest.setTimeout(RENDER_TIMEOUT_MS);

const BUTTERFLIES = { id: 'g1', name: 'Papillons', level: '4 ans', schoolYear: '2026-2027' };

const LINA = {
  id: 's1',
  firstName: 'Lina',
  lastName: 'Zouari',
  dateOfBirth: '2022-09-15',
  sex: 'F',
  classroom: 'Papillons',
  enrollmentDate: '2026-09-01',
  status: 'ACTIVE',
  archivedAt: null,
};

const MARKS_AND_HOMEWORK = /note|évaluation|devoir/i;

beforeEach(() => {
  fakeSchoolApi({
    'GET /api/classes': () => ({ items: [{ ...BUTTERFLIES, studentCount: 1 }], total: 1 }),
    'GET /api/students/s1': () => LINA,
  });
  visit('/students/s1', { id: 's1' });
});
afterEach(close);

describe('the groups of a nursery', () => {
  it('open the timetable of the educator, and no homework', async () => {
    signIn('TEACHER', { type: 'KINDERGARTEN' });

    await open(<ClassesScreen />);

    expect(texts()).toEqual(expect.arrayContaining(['Mes groupes', 'Vos groupes assignés']));
    expect(texts()).toContain('1 enfant');
    expect(buttonNames()).toContain('Mon emploi du temps');
    expect(buttonNames().filter((name) => MARKS_AND_HOMEWORK.test(name))).toEqual([]);
  });

  it('are given to the direction without what is made for marks', async () => {
    signIn('SCHOOL_ADMIN', { type: 'KINDERGARTEN' });

    await open(<ClassesScreen />);

    expect(texts()).toContain('Tous les groupes');
    expect(buttonNames().filter((name) => MARKS_AND_HOMEWORK.test(name))).toEqual([]);
  });

  it('keep homework and assessments in a school that marks its pupils', async () => {
    signIn('TEACHER', { type: 'MIXED' });

    await open(<ClassesScreen />);

    expect(buttonNames()).toEqual(expect.arrayContaining(['Devoirs', 'Évaluations']));
  });
});

describe('the file of a child', () => {
  it('leads to no marks', async () => {
    signIn('TEACHER', { type: 'KINDERGARTEN' });

    await open(<StudentDetailScreen />);

    expect(texts()).toContain('Groupe Papillons');
    expect(buttonNames().filter((name) => MARKS_AND_HOMEWORK.test(name))).toEqual([]);
  });
});
