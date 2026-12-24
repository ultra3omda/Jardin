import { fireEvent, screen, waitFor } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { expect } from 'vitest';

import { Toaster } from '@/components/ui/toaster';
import { refuse } from '@/lib/api/__tests__/fake-school-api';
import { readsInArabic } from '@/lib/test-utils/in-arabic';
import { openWindow, press, sendAsItIs } from '@/lib/test-utils/without-words';

import CommercialAgentsPage from '../agents/page';
import NewOrganizationPage from '../new/page';
import CommercialPage from '../page';
import { anAgent, anOrganization, contractFile, uploadIssued } from './an-organization';

/** Without a Latin letter: an address the form accepts always has some. */
const SHOWN_ADDRESS = '30@10.9';
const TYPED_ADDRESS = 'lina@ecole.example';

const ORGANIZATIONS = '/api/commercial/organizations';
const FIRST = `${ORGANIZATIONS}/jasmins`;

const organization = (overrides: Parameters<typeof anOrganization>[0] = {}) =>
  anOrganization({ name: 'الياسمين', slug: '2026-1', invitedEmail: SHOWN_ADDRESS, ...overrides });

const schools = {
  role: 'COMMERCIAL',
  inKindergarten: false,
  routes: {
    [ORGANIZATIONS]: () => [
      organization(),
      organization({ id: 'b', status: 'ACTIVE', inviteStatus: 'consumed', contractsCount: 2 }),
      organization({ id: 'c', status: 'SUSPENDED', inviteStatus: 'pending' }),
      organization({ id: 'd', inviteStatus: null }),
    ],
    [`${ORGANIZATIONS}/b/contract`]: () => ({ url: 'https://storage.test/1', fileName: 'عقد.PDF' }),
    '/api/commercial/contracts/upload-url': uploadIssued,
    '/contracts/c1.pdf': () => null,
    [`${FIRST}/contract`]: () => ({ id: 'c1' }),
  },
  page: () => (
    <>
      <CommercialPage />
      <Toaster />
    </>
  ),
} as const;

/** The buttons of the first two rows, in this order: the second school has a director. */
const [INVITE_AGAIN, FIRST_CONTRACT, OTHER_CONTRACTS] = [0, 1, 2];

const signed = (name = 'عقد.PDF') => contractFile(name);
const fileField = () => document.querySelector<HTMLInputElement>('input[type="file"]')!;
const fillDates = (...days: string[]) =>
  days.forEach((value, place) =>
    fireEvent.change(document.querySelectorAll('input[type="date"]')[place]!, {
      target: { value },
    }),
  );

readsInArabic('The schools of an agent, one invited again at a wrong address', {
  ...schools,
  open: async (user) => sendAsItIs(user, await openWindow(user, INVITE_AGAIN)),
});

const invitedAgain = (emailSent: boolean) => ({
  ...schools,
  routes: {
    ...schools.routes,
    [`${FIRST}/resend-invite`]: () => ({
      id: 'i2',
      url: 'https://klasso.test/register?token=nouveau',
      expiresAt: '2026-12-30T08:00:00.000Z',
      invitedEmail: SHOWN_ADDRESS,
      emailSent,
    }),
  },
  open: async (user: UserEvent) => {
    const dialog = await openWindow(user, INVITE_AGAIN);
    fireEvent.change(dialog.getByRole('textbox'), { target: { value: TYPED_ADDRESS } });
    await user.click(dialog.getAllByRole('button').at(-1)!);
    await waitFor(() => expect(document.querySelector('dialog input[readonly]')).not.toBeNull());
  },
});

readsInArabic('An invitation that has left', invitedAgain(true));
readsInArabic('An invitation to pass on by hand', invitedAgain(false));

readsInArabic('The first contract of a school, without its file', {
  ...schools,
  open: async (user) => sendAsItIs(user, await openWindow(user, FIRST_CONTRACT)),
});

readsInArabic('The next contract of a school, that ends before it starts', {
  ...schools,
  open: async (user) => {
    const dialog = await openWindow(user, OTHER_CONTRACTS);
    await dialog.findByRole('link');
    await user.upload(fileField(), signed());
    fillDates('2026-11-03', '2027-01-01', '2026-01-01');
    await sendAsItIs(user, dialog);
  },
});

readsInArabic('A contract that has just been kept', {
  ...schools,
  open: async (user) => {
    const dialog = await openWindow(user, FIRST_CONTRACT);
    await user.upload(fileField(), signed());
    fillDates('2026-11-03', '2027-01-01');
    await user.click(dialog.getAllByRole('button').at(-1)!);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  },
});

const newSchool = {
  role: 'COMMERCIAL',
  inKindergarten: false,
  opensAnyway: true,
  page: () => <NewOrganizationPage />,
  routes: { [ORGANIZATIONS]: () => refuse(409, { code: 'SLUG_TAKEN' }) },
} as const;

/** Without the check of the browser, which speaks a language of its own. */
const submit = async () => {
  fireEvent.submit(document.querySelector('form')!);
  await screen.findAllByRole('alert');
};
/** The school, its code, then the first name, the last name and the address of its director. */
const fillSchool = () =>
  ['مدرسة الياسمين', 'jasmins', 'لينا', 'الطرابلسي', TYPED_ADDRESS].forEach((value, place) =>
    fireEvent.change(screen.getAllByRole('textbox')[place]!, { target: { value } }),
  );

readsInArabic('A new school, sent empty', { ...newSchool, open: submit });

readsInArabic('A new school that is refused', {
  ...newSchool,
  open: async () => {
    fillSchool();
    await submit();
  },
});

readsInArabic('A new school whose contract has no file', {
  ...newSchool,
  open: async () => {
    fillSchool();
    fillDates('2026-11-03');
    await submit();
  },
});

const arabicAgent = (id: string, firstName: string, isActive = true) => ({
  ...anAgent(id, firstName, isActive),
  lastName: 'الغربي',
  email: SHOWN_ADDRESS,
});

const agents = {
  role: 'SUPER_ADMIN',
  inKindergarten: false,
  routes: {
    '/api/commercial/agents': (_url: URL, init?: RequestInit) =>
      init?.method === 'POST'
        ? arabicAgent('rim', 'ريم')
        : [arabicAgent('sami', 'سامي'), arabicAgent('nour', 'نور', false)],
  },
  page: () => (
    <>
      <CommercialAgentsPage />
      <Toaster />
    </>
  ),
} as const;

/** After the button of the form that creates an account. */
const CLOSE_FIRST = 1;
const NEW_AGENT = 0;

readsInArabic('The sales agents, one about to leave', {
  ...agents,
  open: async (user) => openWindow(user, CLOSE_FIRST),
});

readsInArabic('A new agent, sent empty', {
  ...agents,
  opensAnyway: true,
  open: async (user) => {
    await press(user, NEW_AGENT);
    await waitFor(() => expect(document.querySelector('form [role="alert"]')).not.toBeNull());
  },
});

readsInArabic('An agent whose account was just created', {
  ...agents,
  open: async (user) => {
    const fields = document.querySelectorAll('form input');
    ['ريم', 'الغربي', TYPED_ADDRESS, 'x'.repeat(12)].forEach((value, place) =>
      fireEvent.change(fields[place]!, { target: { value } }),
    );
    await press(user, NEW_AGENT);
    await screen.findByText(/ريم الغربي/);
  },
});
