import { fireEvent } from '@testing-library/react';

import { refuse } from '@/lib/api/__tests__/fake-school-api';
import { CALENDAR_EVENT_TYPES } from '@/lib/api/calendar';
import { readsInArabic } from '@/lib/test-utils/in-arabic';
import { openWindow, sendAsItIs } from '@/lib/test-utils/without-words';

import CalendarPage from '../page';

const events = [2020, 2099].flatMap((year) =>
  CALENDAR_EVENT_TYPES.map((type, i) => ({
    id: `${year}-${type}`,
    title: 'عطلة الشتاء',
    type,
    startDate: `${year}-01-04T00:00:00.000Z`,
    endDate: `${year}-01-0${4 + i}T00:00:00.000Z`,
    schoolYear: '2026-2027',
    notes: 'تعود الدروس يوم الاثنين.',
  })),
);

const calendar = {
  role: 'SCHOOL_ADMIN',
  page: () => <CalendarPage />,
  routes: {
    '/api/calendar': (_url: URL, init?: RequestInit) =>
      init?.method === 'POST' ? refuse(503) : events,
  },
} as const;

const [NEW, DELETE] = [0, 1];

readsInArabic('The calendar, an event about to be deleted', {
  ...calendar,
  open: async (user) => openWindow(user, DELETE),
});

readsInArabic('An event to add, sent without anything', {
  ...calendar,
  open: async (user) => sendAsItIs(user, await openWindow(user, NEW)),
});

readsInArabic('An event that ends before it starts, then one that is refused', {
  ...calendar,
  open: async (user) => {
    const dialog = await openWindow(user, NEW);
    const [start, end] = document.querySelectorAll('input[type="date"]');
    await user.type(dialog.getAllByRole('textbox')[0] as HTMLElement, 'عطلة');
    fireEvent.change(start as Element, { target: { value: '2027-01-04' } });
    fireEvent.change(end as Element, { target: { value: '2027-01-02' } });
    await sendAsItIs(user, dialog);
    fireEvent.change(end as Element, { target: { value: '2027-01-08' } });
    await sendAsItIs(user, dialog);
  },
});

readsInArabic('The calendar, as a family reads it', { ...calendar, role: 'PARENT' });
