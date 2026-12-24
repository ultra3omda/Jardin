import { cleanup, fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { CreateTenantResponse, TenantSummary } from '@/lib/api/admin-tenants';
import { closeSchool, fakeSchoolApi, refuse, signIn } from '@/lib/api/__tests__/fake-school-api';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import { readsInArabic } from '@/lib/test-utils/in-arabic';
import { latinWords } from '@/lib/test-utils/in-locale';
import { openWindow, sendAsItIs } from '@/lib/test-utils/without-words';

import TenantDetailPage from '../[id]/page';
import NewTenantPage from '../new/page';
import AdminTenantsPage from '../page';
import { aSchool, anInvite } from './a-school';

const SCHOOLS = '/api/admin/tenants';
const SCHOOL = `${SCHOOLS}/oliviers`;

/** Without a Latin letter: an address the form accepts always has some. */
const SHOWN_ADDRESS = '30@10.9';
const TYPED_ADDRESS = 'lina@ecole.example';

const school = (overrides: Partial<TenantSummary> = {}) =>
  aSchool({ name: 'الزيتون', slug: '2026-1', invitedEmail: SHOWN_ADDRESS, ...overrides });

const platform = { role: 'SUPER_ADMIN', inKindergarten: false } as const;
const schoolPage = () => <TenantDetailPage params={{ id: 'oliviers' }} />;

readsInArabic('The schools of the platform', {
  ...platform,
  page: () => <AdminTenantsPage />,
  routes: {
    [SCHOOLS]: () => [
      school({ id: 'a', adminOnboarded: true, inviteStatus: 'consumed' }),
      school({ id: 'b', type: 'PRIMARY_SCHOOL' }),
      school({ id: 'c', type: 'MIXED', inviteStatus: 'expired' }),
      school({ id: 'd', inviteStatus: null }),
    ],
  },
});

readsInArabic('A school, its director invited again at a wrong address', {
  ...platform,
  page: schoolPage,
  routes: { [SCHOOL]: () => school() },
  open: async (user) => sendAsItIs(user, await openWindow(user, 0)),
});

/** Without the check of the browser, which speaks a language of its own. */
const submit = () => fireEvent.submit(document.querySelector('form')!);

/** The school, its code, then the first name, the last name and the address of its director. */
const fillSchool = () =>
  ['مدرسة الزيتون', 'oliviers', 'لينا', 'الطرابلسي', TYPED_ADDRESS].forEach((value, place) =>
    fireEvent.change(screen.getAllByRole('textbox')[place]!, { target: { value } }),
  );

const newSchool = {
  ...platform,
  opensAnyway: true,
  page: () => <NewTenantPage />,
  routes: { [SCHOOLS]: () => refuse(409, { code: 'SLUG_TAKEN' }) },
} as const;

readsInArabic('A new school, sent empty with a colour nobody can read', {
  ...newSchool,
  open: async () => {
    fireEvent.change(screen.getAllByRole('textbox').at(-1)!, { target: { value: 'أخضر' } });
    submit();
    await screen.findAllByRole('alert');
  },
});

readsInArabic('A new school that is refused', {
  ...newSchool,
  open: async () => {
    fillSchool();
    submit();
    await screen.findAllByRole('alert');
  },
});

describe('In Arabic too', () => {
  beforeEach(() => signIn('SUPER_ADMIN'));
  afterEach(() => {
    cleanup();
    closeSchool();
  });

  it.each<[string, Partial<TenantSummary>]>([
    ['has nobody to run it', { inviteStatus: null, invitedEmail: null }],
    ['waits for an address that failed', { isDomainAutomated: true, domainStatus: 'FAILED' }],
    [
      'invited somebody too long ago',
      { inviteStatus: 'expired', isDomainAutomated: true, domainStatus: 'PROVISIONING' },
    ],
    [
      'waits for a second director',
      { adminOnboarded: true, isDomainAutomated: true, domainStatus: 'NONE' },
    ],
    ['waited too long for a second one', { adminOnboarded: true, inviteStatus: 'expired' }],
    [
      'is in use, at its own address',
      {
        adminOnboarded: true,
        inviteStatus: 'consumed',
        isDomainAutomated: true,
        domainStatus: 'ACTIVE',
        customDomain: '2026.1',
      },
    ],
  ])('a school that %s', async (_situation, state) => {
    fakeSchoolApi({ [SCHOOL]: () => school(state) });
    renderScreen(schoolPage(), 'ar');
    await openWindow(userEvent.setup(), 0);

    expect(latinWords(document.body)).toEqual([]);
  });

  it('a school that is not found', async () => {
    fakeSchoolApi({ [SCHOOL]: () => refuse(404, { code: 'TENANT_NOT_FOUND' }) });
    renderScreen(schoolPage(), 'ar');

    expect(await screen.findByRole('status')).toHaveTextContent(/المؤسسة/);
    expect(latinWords(document.body)).toEqual([]);
  });

  it.each<[string, Partial<CreateTenantResponse>, boolean]>([
    ['its director was invited', {}, true],
    ['the e-mail did not leave', { inviteEmailSent: false }, true],
    ['no e-mail was wanted', { inviteEmailSent: false }, false],
    [
      'it waits for its own address',
      { invite: null, tenant: school({ customDomain: '2026.1' }) },
      true,
    ],
  ])('a school just created: %s', async (_news, answer, emailIt) => {
    const created = { tenant: school(), invite: anInvite(SHOWN_ADDRESS), inviteEmailSent: true };
    fakeSchoolApi({ [SCHOOLS]: () => ({ ...created, ...answer }) });
    renderScreen(<NewTenantPage />, 'ar');
    fillSchool();
    if (!emailIt) fireEvent.click(screen.getByRole('checkbox'));
    submit();
    await screen.findByRole('heading', { level: 1, name: /الزيتون/ });

    // Nothing is left in Latin letters but the address that was typed.
    expect(latinWords(document.body)).toEqual(TYPED_ADDRESS.split(/[@.]/));
  });
});
