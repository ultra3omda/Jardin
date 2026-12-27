import { fireEvent, screen, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';

import type { Activity } from '@/lib/api/activities';
import { refuse } from '@/lib/api/__tests__/fake-school-api';
import { readsInArabic } from '@/lib/test-utils/in-arabic';
import { chooseByPlace } from '@/lib/test-utils/row-menu';

import ActivitiesPage from '../page';

const PHOTO = 'https://assets.example.test/activity-reports/t1/1.jpg';
const ZOO: Activity = {
  id: 'a1',
  name: 'زيارة حديقة الحيوانات',
  description: 'مع كل المجموعة',
  category: 'OUTING',
  scheduledAt: '2026-10-14T09:00:00.000Z',
  durationMin: 90,
  location: 'البلفيدير',
  responsibleUserId: 'u2',
  responsibleName: 'ليلى منصور',
  classId: 'c1',
  className: 'المجموعة الأولى',
  participantCount: 0,
  report: {
    title: 'يوم جميل',
    summary: 'رأينا الأسود.',
    photoUrls: [PHOTO, `${PHOTO}?2`],
    visibleToParent: true,
    generatedAt: '2026-10-15T09:00:00.000Z',
  },
  createdAt: '',
  updatedAt: '',
};
const activities: Activity[] = [
  { ...ZOO, id: 'a2', category: 'ART', classId: null, className: null, report: null },
  { ...ZOO, id: 'a3', category: 'MUSIC', scheduledAt: null },
  { ...ZOO, id: 'a4', category: 'SPORT' },
  ZOO,
  { ...ZOO, id: 'a5', category: 'OTHER' },
];
const [WITHOUT_CLASS, WITH_CLASS] = [0, 3];
const [PARTICIPANTS_OF, REPORT] = [1, 2];
const PARTICIPANTS = [{ id: 'p1', studentId: 's1', studentName: 'سلمى بن علي' }];
const staff = {
  role: 'SCHOOL_ADMIN',
  page: () => <ActivitiesPage />,
  routes: {
    '/api/activities': () => ({ items: activities, total: 60 }),
    '/api/activities/a1/participations': () => PARTICIPANTS,
    '/api/activities/a2/participations': () => PARTICIPANTS,
    '/api/activities/a1/participations/fill-from-attendance': () => ({
      items: PARTICIPANTS,
      total: 1,
      present: 1,
      late: 1,
      added: 2,
    }),
    '/api/activities/a1/participations/s1': () => refuse(503),
    '/api/activities/a1/report': () => ({ id: 'r1', activityId: 'a1', ...ZOO.report }),
    '/api/activities/a1/report/pdf': () => refuse(503),
    '/api/teachers': () => ({
      items: [{ id: 'u3', firstName: 'سامي', lastName: 'الطرابلسي' }],
      total: 1,
    }),
    '/api/classes': () => ({
      items: [{ id: 'c1', name: 'المجموعة الأولى', level: 'الأولى', schoolYear: '2026-2027' }],
      total: 1,
    }),
    '/api/students/directory': () => ({
      items: [{ id: 's1', firstName: 'سلمى', lastName: 'بن علي', classId: 'c1', className: null }],
      total: 1,
    }),
  },
} as const;

/** The buttons of an activity, after its menu: participants, report; in the menu: change, remove. */
const pressUnder = async (user: UserEvent, card: number, button: number) => {
  const shown = (await screen.findAllByRole('article'))[card] as HTMLElement;
  await user.click(within(shown).getAllByRole('button')[button] as HTMLElement);
  return within(await screen.findByRole('dialog'));
};
const chooseUnder = async (user: UserEvent, card: number, item: number) => {
  const inside = (await screen.findAllByRole('article'))[card];
  await chooseByPlace(user, item, { inside });
  return within(await screen.findByRole('dialog'));
};
const pressLast = async (user: UserEvent, scope: ReturnType<typeof within>) =>
  user.click(scope.getAllByRole('button').at(-1) as HTMLElement);

readsInArabic('The activities of a school, one about to be removed', {
  ...staff,
  open: async (user) => chooseUnder(user, WITH_CLASS, -1),
});

readsInArabic('An activity without a report, about to be removed', {
  ...staff,
  open: async (user) => chooseUnder(user, WITHOUT_CLASS, -1),
});

readsInArabic('Those who take part in an activity, enrolled from the roll call', {
  ...staff,
  open: async (user) => {
    const dialog = await pressUnder(user, WITH_CLASS, PARTICIPANTS_OF);
    const remove = await dialog.findByRole('button', { name: /سلمى/ });
    await user.click(remove);
    await dialog.findByRole('alert');
    // The first button closes the window, the second enrols those who were there.
    await user.click(dialog.getAllByRole('button')[1] as HTMLElement);
    await dialog.findByRole('status');
    await user.click(dialog.getByRole('combobox'));
    await user.type(screen.getAllByRole('combobox').at(-1) as HTMLElement, 'سلمى');
    await user.click(await screen.findByRole('option', { name: /سلمى/ }));
  },
});

readsInArabic('Those who take part in an activity without a class', {
  ...staff,
  open: async (user) => pressUnder(user, WITHOUT_CLASS, PARTICIPANTS_OF),
});

readsInArabic('The report of an activity, being corrected', {
  ...staff,
  open: async (user) => {
    const dialog = await pressUnder(user, WITH_CLASS, REPORT);
    const [title, summary] = await dialog.findAllByRole('textbox');
    fireEvent.change(title as HTMLElement, { target: { value: '' } });
    fireEvent.change(summary as HTMLElement, { target: { value: '' } });
    await pressLast(user, dialog);
    await dialog.findAllByRole('alert');
  },
});

readsInArabic('An activity being corrected, with nothing right', {
  ...staff,
  open: async (user) => {
    const dialog = await chooseUnder(user, WITH_CLASS, 0);
    fireEvent.change(dialog.getAllByRole('textbox')[0] as HTMLElement, { target: { value: '' } });
    fireEvent.change(dialog.getByRole('spinbutton'), { target: { value: '0' } });
    fireEvent.submit(document.querySelector('form') as HTMLFormElement);
    await dialog.findAllByRole('alert');
  },
});

readsInArabic('The activities that a search does not find', {
  ...staff,
  role: 'TEACHER',
  routes: { ...staff.routes, '/api/activities': () => ({ items: [], total: 0 }) },
  open: async (user) => {
    await user.type(await screen.findByRole('searchbox'), 'سباحة');
    await screen.findByText(/«\s?سباحة\s?»/);
  },
});

readsInArabic('The report that a parent reads, whose PDF is not given', {
  ...staff,
  role: 'PARENT',
  open: async (user) => {
    const dialog = await pressUnder(user, WITH_CLASS, 0);
    await pressLast(user, dialog);
    await dialog.findByRole('alert');
  },
});
