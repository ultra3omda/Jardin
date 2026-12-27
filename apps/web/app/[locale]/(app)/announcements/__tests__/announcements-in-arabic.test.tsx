import { fireEvent } from '@testing-library/react';

import { Toaster } from '@/components/ui/toaster';
import { refuse } from '@/lib/api/__tests__/fake-school-api';
import { readsInArabic } from '@/lib/test-utils/in-arabic';
import { openFromMenu, openWindow, sendAsItIs } from '@/lib/test-utils/without-words';

import AnnouncementsPage from '../page';

const LONG_TEXT = 'ينعقد الاجتماع في قاعة المطالعة، ويحضره كل الأولياء. '.repeat(12);

const announcement = (id: string, rest: Record<string, unknown> = {}) => ({
  id,
  title: 'اجتماع الأولياء',
  body: LONG_TEXT,
  audience: 'PARENTS',
  kind: 'CIRCULAIRE',
  attachmentUrl: 'https://files.school.test/circular.pdf',
  authorId: 'user-SCHOOL_ADMIN',
  authorName: 'سلمى الطرابلسي',
  publishAt: '2026-10-20T08:00:00.000Z',
  ...rest,
});

const PLANNED = '2099-01-04T07:30:00.000Z';

const announcements = {
  role: 'SCHOOL_ADMIN',
  page: () => (
    <>
      <AnnouncementsPage />
      <Toaster />
    </>
  ),
  routes: {
    '/api/announcements': (_url: URL, init?: RequestInit) =>
      init?.method === 'POST'
        ? refuse(400, { code: 'CIRCULAR_NEEDS_DOCUMENT' })
        : {
            items: [
              announcement('a1', { publishAt: PLANNED }),
              announcement('a2', { audience: 'TEACHERS', kind: 'NEWS', attachmentUrl: null }),
              announcement('a3', { audience: 'STAFF' }),
              announcement('a4', { audience: 'ALL' }),
            ],
            total: 60,
          },
  },
} as const;

/** The first button of the page writes a new one; each card has its own menu. */
const NEW = 0;
const [FIRST_CARD, SECOND_CARD] = [0, 1];
const [EDIT, DELETE] = [0, -1];

readsInArabic('The announcements, one about to be deleted', {
  ...announcements,
  open: async (user) => openFromMenu(user, DELETE, FIRST_CARD),
});

readsInArabic('An announcement sent without anything', {
  ...announcements,
  open: async (user) => sendAsItIs(user, await openWindow(user, NEW)),
});

readsInArabic('A circular sent without its document, for a day that is past', {
  ...announcements,
  open: async (user) => {
    const dialog = await openWindow(user, NEW);
    const [, kind] = dialog.getAllByRole('combobox');
    await user.selectOptions(kind as HTMLElement, 'CIRCULAIRE');
    for (const field of dialog.getAllByRole('textbox')) await user.type(field, 'عطلة');
    await sendAsItIs(user, dialog);
    await user.selectOptions(kind as HTMLElement, 'NEWS');
    const day = document.querySelector('input[type="datetime-local"]') as HTMLElement;
    fireEvent.change(day, { target: { value: '2020-01-04T08:30' } });
    await sendAsItIs(user, dialog);
  },
});

readsInArabic('An announcement being corrected before it is published', {
  ...announcements,
  open: async (user) => openFromMenu(user, EDIT, FIRST_CARD),
});

readsInArabic('A published announcement being corrected', {
  ...announcements,
  open: async (user) => openFromMenu(user, EDIT, SECOND_CARD),
});

readsInArabic('The announcements, as a family reads them', { ...announcements, role: 'PARENT' });
