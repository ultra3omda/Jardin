import { fireEvent, waitFor } from '@testing-library/react';
import { expect } from 'vitest';

import { Toaster } from '@/components/ui/toaster';
import type { InviteToken } from '@/lib/api/admin-invite-tokens';
import { readsInArabic } from '@/lib/test-utils/in-arabic';
import { openWindow, sendAsItIs } from '@/lib/test-utils/without-words';

import AdminInviteTokensPage from '../page';

const INVITES = '/api/admin/invite-tokens';

/** Without a Latin letter: an address the form accepts always has some. */
const SHOWN_ADDRESS = '30@10.9';
const TYPED_ADDRESS = 'nour@ecole.example';

const invite = (overrides: Partial<InviteToken> = {}): InviteToken => ({
  id: 'i1',
  invitedEmail: SHOWN_ADDRESS,
  intendedRole: 'SCHOOL_ADMIN',
  createdAt: '2026-12-20T08:00:00.000Z',
  expiresAt: '2026-12-27T08:00:00.000Z',
  consumedAt: null,
  status: 'pending',
  tenantId: 'oliviers',
  organizationName: 'الزيتون',
  ...overrides,
});

const invitations = {
  role: 'SUPER_ADMIN',
  inKindergarten: false,
  routes: {
    [INVITES]: (_url: URL, init?: RequestInit) =>
      init?.method === 'POST'
        ? { ...invite(), token: 't', url: 'https://klasso.test/register?token=t' }
        : [
            invite(),
            invite({ id: 'i2', invitedEmail: null, tenantId: null, organizationName: null }),
            invite({ id: 'i3', status: 'consumed' }),
            invite({ id: 'i4', status: 'expired' }),
          ],
    [`${INVITES}/i1`]: () => null,
  },
  page: () => (
    <>
      <AdminInviteTokensPage />
      <Toaster />
    </>
  ),
} as const;

/** The button that invites somebody comes before those that revoke what still waits. */
const [INVITE, REVOKE_FIRST, REVOKE_OPEN_LINK] = [0, 1, 2];

readsInArabic('The invitations of the platform, one about to be revoked', {
  ...invitations,
  open: async (user) => openWindow(user, REVOKE_FIRST),
});

readsInArabic('A link that anybody can use, about to be revoked', {
  ...invitations,
  open: async (user) => openWindow(user, REVOKE_OPEN_LINK),
});

readsInArabic('An invitation that was just revoked', {
  ...invitations,
  open: async (user) => {
    const dialog = await openWindow(user, REVOKE_FIRST);
    await user.click(dialog.getAllByRole('button').at(-1)!);
    await waitFor(() => expect(document.querySelector('dialog')).toBeNull());
  },
});

readsInArabic('An invitation to create a school, sent empty', {
  ...invitations,
  open: async (user) => sendAsItIs(user, await openWindow(user, INVITE)),
});

readsInArabic('An invitation to create a school, with its link', {
  ...invitations,
  open: async (user) => {
    const dialog = await openWindow(user, INVITE);
    fireEvent.change(dialog.getByRole('textbox'), { target: { value: TYPED_ADDRESS } });
    await user.click(dialog.getAllByRole('button').at(-1)!);
    await waitFor(() => expect(document.querySelector('dialog input[readonly]')).not.toBeNull());
  },
});
