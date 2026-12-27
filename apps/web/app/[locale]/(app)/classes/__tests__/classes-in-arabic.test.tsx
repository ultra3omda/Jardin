import { fireEvent, screen, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';

import { refuse } from '@/lib/api/__tests__/fake-school-api';
import { readsInArabic } from '@/lib/test-utils/in-arabic';
import { chooseByPlace } from '@/lib/test-utils/row-menu';

import { ClassDetail } from '../[id]/class-detail';
import ClassesPage from '../page';
import { ARABIC_CLASS, ARABIC_SCHOOL } from './an-arabic-class';

const direction = { role: 'SCHOOL_ADMIN', routes: ARABIC_SCHOOL } as const;
const list = { ...direction, page: () => <ClassesPage /> };
const detail = { ...direction, page: () => <ClassDetail id="c1" /> };

/** The buttons of the first class: change, remove. */
const pressInLine = async (user: UserEvent, button: number) => {
  const [line] = await screen.findAllByRole('listitem');
  await chooseByPlace(user, button, { inside: line });
  return within(await screen.findByRole('dialog'));
};
const sendForms = async () => {
  document.querySelectorAll('form').forEach((form) => fireEvent.submit(form));
  await screen.findAllByRole('alert');
};

readsInArabic('The classes of a school, one about to be removed', {
  ...list,
  open: async (user) => pressInLine(user, 1),
});

readsInArabic('A class being created, sent without anything', {
  ...list,
  open: async (user) => {
    await user.click((await screen.findAllByRole('button'))[0] as HTMLElement);
    await sendForms();
  },
});

readsInArabic('A class being corrected', {
  ...list,
  open: async (user) => pressInLine(user, 0),
});

readsInArabic('The page of a class, its two forms sent without anything', {
  ...detail,
  open: async (user) => {
    for (const button of await screen.findAllByRole('button', { expanded: false })) {
      await user.click(button);
    }
    await screen.findAllByRole('option', { name: /ليلى/ });
    await sendForms();
  },
});

readsInArabic('A class whose teacher is about to leave', {
  ...detail,
  open: async (user) => user.click(await screen.findByRole('button', { name: /سامي/ })),
});

readsInArabic('A lesson about to be removed', {
  ...detail,
  open: async (user) => {
    const timetable = within(await screen.findByRole('table'));
    await user.click(timetable.getAllByRole('button')[0] as HTMLElement);
  },
});

readsInArabic('A class of a school that has no teacher and no subject', {
  ...detail,
  routes: {
    ...ARABIC_SCHOOL,
    '/api/teachers': () => ({ items: [], total: 0 }),
    '/api/subjects': () => ({ items: [], total: 0 }),
  },
  open: async (user) => {
    for (const button of await screen.findAllByRole('button', { expanded: false })) {
      await user.click(button);
    }
  },
});

readsInArabic('A class whose choices could not be loaded', {
  ...detail,
  routes: { ...ARABIC_SCHOOL, '/api/teachers': () => refuse(503) },
  open: async (user) => {
    const [form] = await screen.findAllByRole('button', { expanded: false });
    await user.click(form as HTMLElement);
  },
});

readsInArabic('The page of a class a teacher reads', { ...detail, role: 'TEACHER' });

readsInArabic('A class that does not exist any more', {
  ...detail,
  routes: { ...ARABIC_SCHOOL, '/api/classes/c1': () => refuse(404) },
});

readsInArabic('A class with one lesson that has lost its teacher', {
  ...detail,
  routes: {
    ...ARABIC_SCHOOL,
    '/api/classes/c1': () => ({
      ...ARABIC_CLASS,
      timeSlots: ARABIC_CLASS.timeSlots?.slice(1),
    }),
  },
});
