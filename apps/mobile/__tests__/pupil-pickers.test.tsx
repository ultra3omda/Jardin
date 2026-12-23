import type { JSX } from 'react';

import ManageDisciplineScreen from '@/app/(app)/manage/discipline';
import ManageFinanceScreen from '@/app/(app)/manage/finance';
import ManageHealthScreen from '@/app/(app)/manage/health';
import ManageObservationsScreen from '@/app/(app)/manage/observations';
import { JournalComposer } from '@/components/school-life/journal-composer';
import { StudentPicker } from '@/components/students/student-picker';
import {
  fakeSchoolApi,
  LARGE_SCHOOL,
  pupil,
  pupilRoutes,
  refuse,
  signIn,
} from './support/fake-school-api';
import { buttonNames, close, open, press, RENDER_TIMEOUT_MS, texts, type } from './support/screen';

jest.setTimeout(RENDER_TIMEOUT_MS);

afterEach(close);

const FORMS: [name: string, screen: JSX.Element, openForm?: string][] = [
  ['discipline', <ManageDisciplineScreen key="discipline" />, 'Signaler un incident'],
  ['observations', <ManageObservationsScreen key="observations" />],
  ['health records', <ManageHealthScreen key="health" />, 'Nouveau dossier'],
  ['daily journal', <JournalComposer key="journal" visible onClose={jest.fn()} />],
  ['invoices', <ManageFinanceScreen key="finance" />, 'Nouvelle facture'],
];

describe.each(FORMS)('Pupil picker of the %s form', (_name, screen, openForm) => {
  it('finds the last pupil of a school of 600', async () => {
    signIn('SCHOOL_ADMIN');
    fakeSchoolApi(pupilRoutes(LARGE_SCHOOL));
    await open(screen);
    if (openForm) await press(openForm);

    await press('Élève.');
    await type('Rechercher dans la liste', 'zouari');
    await press('Zouari Ali');

    expect(buttonNames()).toContain('Élève. Zouari Ali');
  });
});

describe('Pupil picker without pupils', () => {
  it('reports a failure, not an empty school, and recovers on retry', async () => {
    signIn('TEACHER');
    let isDown = true;
    fakeSchoolApi({
      'GET /api/students/directory': () =>
        isDown ? refuse(503) : { items: [pupil('p1', 'Lina', 'Trabelsi')], total: 1 },
    });
    await open(<StudentPicker value="p1" onChange={jest.fn()} />);

    expect(texts()).toContain('Impossible de charger les élèves.');
    expect(buttonNames()).not.toContain('Élève. Aucun élève');

    isDown = false;
    await press('Réessayer');

    expect(buttonNames()).toEqual(['Élève. Trabelsi Lina']);
    expect(texts()).not.toContain('Impossible de charger les élèves.');
  });

  it('says so when no pupil is enrolled yet', async () => {
    signIn('TEACHER');
    fakeSchoolApi(pupilRoutes([]));
    await open(<StudentPicker value="" onChange={jest.fn()} />);

    expect(buttonNames()).toEqual(['Élève. Aucun élève']);
  });
});
