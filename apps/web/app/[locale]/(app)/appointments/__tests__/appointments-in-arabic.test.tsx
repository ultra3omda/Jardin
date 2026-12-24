import { fireEvent, screen, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';

import { Toaster } from '@/components/ui/toaster';
import { refuse } from '@/lib/api/__tests__/fake-school-api';
import { readsInArabic } from '@/lib/test-utils/in-arabic';
import { openWindow, sendAsItIs } from '@/lib/test-utils/without-words';

import AppointmentsPage from '../page';
import { ARABIC_AGENDA } from './an-arabic-agenda';

const team = {
  role: 'SCHOOL_ADMIN',
  page: () => (
    <>
      <AppointmentsPage />
      <Toaster />
    </>
  ),
  routes: ARABIC_AGENDA,
} as const;
const family = { ...team, role: 'PARENT' } as const;

const NEW_SLOT = 0;

const buttonsOf = async (place: number) => {
  const table = await screen.findByRole('table');
  const row = within(table).getAllByRole('row')[place] as HTMLElement;
  return within(row).getAllByRole('button');
};

/** A choice among those of a list, whatever it is called. */
async function choose(user: UserEvent, list: HTMLElement | undefined, place: number) {
  const option = within(list as HTMLElement).getAllByRole('option')[place];
  await user.selectOptions(list as HTMLElement, option as HTMLElement);
}

function writeTimes(day: string, start: string, end: string): void {
  const [dayField] = document.querySelectorAll('dialog input[type="date"]');
  const [startField, endField] = document.querySelectorAll('dialog input[type="time"]');
  fireEvent.change(dayField as Element, { target: { value: day } });
  fireEvent.change(startField as Element, { target: { value: start } });
  fireEvent.change(endField as Element, { target: { value: end } });
}

readsInArabic('The requests of families, one about to be cancelled', {
  ...team,
  open: async (user) => {
    const answers = await buttonsOf(1);
    await user.click(answers.at(-1) as HTMLElement);
    await screen.findByRole('dialog');
  },
});

readsInArabic('A request that can no longer be confirmed', {
  ...team,
  routes: {
    ...ARABIC_AGENDA,
    '/api/appointments/a-REQUESTED': () => refuse(409, { code: 'APPOINTMENT_CLOSED' }),
  },
  open: async (user) => {
    const answers = await buttonsOf(1);
    // After the text of the family, which can be unfolded.
    await user.click(answers[1] as HTMLElement);
    await screen.findByRole('alert');
  },
});

readsInArabic('The appointments that are over', {
  ...team,
  open: async (user) => {
    await user.click((await screen.findAllByRole('tab'))[1] as HTMLElement);
    await buttonsOf(1);
  },
});

readsInArabic('A time slot to open, sent without anything', {
  ...team,
  open: async (user) => sendAsItIs(user, await openWindow(user, NEW_SLOT)),
});

readsInArabic('A time slot that ends before it starts, then one that is refused', {
  ...team,
  open: async (user) => {
    const dialog = await openWindow(user, NEW_SLOT);
    await dialog.findAllByRole('option', { name: /سامي/ });
    await choose(user, dialog.getAllByRole('combobox')[0], 1);
    writeTimes('2099-01-04', '15:00', '14:00');
    await sendAsItIs(user, dialog);
    writeTimes('2099-01-04', '15:00', '16:00');
    await sendAsItIs(user, dialog);
  },
});

readsInArabic('A free time slot about to be deleted', {
  ...team,
  open: async (user) => {
    const [free] = await screen.findAllByRole('listitem');
    await user.click(within(free as HTMLElement).getByRole('button'));
    await screen.findByRole('dialog');
  },
});

readsInArabic('A type of appointment, sent without anything', {
  ...team,
  open: async (user) => {
    await user.click((await screen.findAllByRole('button')).at(-1) as HTMLElement);
    const dialog = within(await screen.findByRole('dialog'));
    await user.clear(dialog.getByRole('spinbutton'));
    await sendAsItIs(user, dialog);
  },
});

readsInArabic('The appointments of a parent, one about to be cancelled', {
  ...family,
  open: async (user) => {
    const [first] = await screen.findAllByRole('listitem');
    await user.click(
      within(first as HTMLElement)
        .getAllByRole('button')
        .at(-1) as HTMLElement,
    );
    await screen.findByRole('dialog');
  },
});

readsInArabic('An appointment that a parent asks for in vain', {
  ...family,
  open: async (user) => {
    await user.click((await screen.findAllByRole('button')).at(-1) as HTMLElement);
    const dialog = within(await screen.findByRole('dialog'));
    await sendAsItIs(user, dialog);
  },
});

readsInArabic('Time slots that a parent cannot book yet', {
  ...family,
  routes: { ...ARABIC_AGENDA, '/api/appointments/types': () => [] },
});
