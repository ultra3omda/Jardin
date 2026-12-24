/** Archiving a pupil whose fees are not all paid: the direction decides what becomes of the rest. */
import StudentDetailScreen from '@/app/(app)/students/[id]';
import i18n from '@/lib/i18n';
import { visit } from '@/lib/test-utils/expo-router-mock';
import { formatAmount } from '@/lib/school/money';
import { fakeSchoolApi, refuse, signIn } from './support/fake-school-api';
import { buttonNames, close, open, press, RENDER_TIMEOUT_MS, texts } from './support/screen';

jest.setTimeout(RENDER_TIMEOUT_MS);

jest.mock('expo-router', () => ({
  ...jest.requireActual<object>('@/lib/test-utils/expo-router-mock'),
  Link: ({ children }: { children: unknown }) => children,
}));

const ALI = {
  id: 's1',
  firstName: 'Ali',
  lastName: 'Zouari',
  dateOfBirth: '2018-09-15',
  sex: 'M',
  enrollmentDate: '2024-09-01',
  status: 'ACTIVE',
};
const ARCHIVED_NOTICE = /Cette fiche est archivée/;

/** A school that archives a pupil who owes something only once it is told what becomes of it. */
async function openFile(owed: object, answers: (() => unknown)[] = []) {
  const asked: (string | null)[] = [];
  let archivedAt: string | null = null;
  fakeSchoolApi({
    'GET /api/students/s1': () => ({ ...ALI, archivedAt }),
    'DELETE /api/students/s1': ({ searchParams }) => {
      const choice = searchParams.get('openBalance');
      asked.push(choice);
      if (!choice) return refuse(409, { code: 'STUDENT_HAS_OPEN_BALANCE', ...owed });
      const unusual = answers.shift();
      if (unusual) return unusual();
      archivedAt = '2027-01-05T09:00:00.000Z';
      return {};
    },
  });
  await open(<StudentDetailScreen />);
  return asked;
}

async function ask() {
  await press("Archiver l'élève");
  await press('Archiver');
}

beforeEach(() => {
  signIn('SCHOOL_ADMIN');
  visit('/students/s1', { id: 's1' });
});
afterEach(async () => {
  await close();
  await i18n.changeLanguage('fr');
});

it('is asked what becomes of the instalments to come, once told what is owed', async () => {
  const asked = await openFile({ due: 120, upcoming: 640 });

  await ask();
  expect(texts()).toContain('Il reste des frais à payer');
  expect(texts()).toContain(
    `Ali Zouari : ${formatAmount(120)} à régler, ${formatAmount(640)} à venir`,
  );
  expect(texts()).toContain('Que deviennent les échéances à venir ?');
  expect(texts().join('\n')).toContain('Elles reviennent si vous restaurez la fiche.');
  await expect(press('Archiver')).rejects.toThrow(/disabled/);

  await press('Les annuler');
  await press('Archiver');
  expect(asked).toEqual([null, 'cancel']);
  expect(texts().join('\n')).toMatch(ARCHIVED_NOTICE);
});

it('may keep the instalments to come', async () => {
  const asked = await openFile({ due: 0, upcoming: 640 });

  await ask();
  expect(texts()).toContain(`Ali Zouari : ${formatAmount(640)} à venir`);
  await press('Les garder');
  await press('Archiver');

  expect(asked).toEqual([null, 'keep']);
});

it('says that what is already due stays to pay, with nothing to choose', async () => {
  const asked = await openFile({ due: 120, upcoming: 0 });

  await ask();
  expect(texts()).toContain(`Ali Zouari : ${formatAmount(120)} à régler`);
  expect(texts()).toContain('Ce qui est déjà dû reste à payer.');
  expect(buttonNames()).not.toContain('Les annuler');
  await press('Archiver');

  expect(asked).toEqual([null, 'keep']);
  expect(texts().join('\n')).toMatch(ARCHIVED_NOTICE);
});

it('leaves the pupil where they are when nobody decides', async () => {
  const asked = await openFile({ due: 120, upcoming: 640 });

  await ask();
  await press('Annuler');

  expect(asked).toEqual([null]);
  expect(texts()).not.toContain('Il reste des frais à payer');
  expect(buttonNames()).toContain("Modifier l'élève");
});

it('keeps the question, the choice and the reason when the answer was a failure', async () => {
  const asked = await openFile({ due: 120, upcoming: 640 }, [() => refuse(503)]);

  await ask();
  await press('Les annuler');
  await press('Archiver');
  expect(texts()).toContain('Que deviennent les échéances à venir ?');
  expect(texts().join('\n')).toMatch(/Erreur : /);

  await press('Archiver');
  expect(asked).toEqual([null, 'cancel', 'cancel']);
  expect(texts().join('\n')).toMatch(ARCHIVED_NOTICE);
});

describe('Bringing the pupil back', () => {
  /** Ali in the archive, and what he owes again once he is back. */
  async function bringBack(owedAgain: object | null) {
    let archivedAt: string | null = '2027-01-05T09:00:00.000Z';
    fakeSchoolApi({
      'GET /api/students/s1': () => ({ ...ALI, archivedAt }),
      'POST /api/students/s1/restore': () => {
        archivedAt = null;
        return { ...ALI, archivedAt, owedAgain };
      },
    });
    await open(<StudentDetailScreen />);
    await press('Restaurer');
    expect(texts().join('\n')).not.toMatch(ARCHIVED_NOTICE);
  }
  const amount = formatAmount(700);

  it.each([
    [7, 0, `7 échéances à venir, ${amount}, sont de nouveau à régler.`],
    [1, 0, `1 échéance à venir, ${amount}, est de nouveau à régler.`],
    [7, 2, `7 échéances, ${amount}, sont de nouveau à régler, dont 2 en retard.`],
    [1, 1, `1 échéance en retard, ${amount}, est de nouveau à régler.`],
  ])('says that %i came back, %i of them late', async (count, late, expected) => {
    await bringBack({ count, amount: 700, late });

    expect(texts()).toContain(expected);
  });

  it('says nothing of the fees when none came back', async () => {
    await bringBack(null);

    expect(texts().join('\n')).not.toMatch(/à régler/);
  });
});

it('is asked in the language of the reader', async () => {
  await i18n.changeLanguage('ar');
  await openFile({ due: 120, upcoming: 640 });

  await press(i18n.t('students.archive'));
  await press(i18n.t('common.archive'));

  for (const text of [
    'لا تزال هناك رسوم للدفع',
    'ما مصير الأقساط القادمة؟',
    'إلغاؤها',
    'إبقاؤها',
  ]) {
    expect(texts()).toContain(text);
  }
});
