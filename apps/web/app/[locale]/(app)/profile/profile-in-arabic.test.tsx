import { screen, waitFor } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { expect } from 'vitest';

import { readsInArabic } from '@/lib/test-utils/in-arabic';

import { DeleteAccountDialog } from './delete-account-dialog';
import ProfilePage from './page';

const routes = {
  '/api/users/me/sessions': () => [
    {
      id: 'unknown',
      userAgent: null,
      ip: '196.203.1.2',
      createdAt: '2026-12-01T08:00:00.000Z',
      expiresAt: '2026-12-31T08:00:00.000Z',
    },
  ],
  '/api/users/me/notification-preferences': () => ({
    pushEnabled: true,
    emailNotificationsEnabled: false,
    pushRegistered: false,
  }),
};

/** Sends the two forms as they are: the name is emptied, the passwords were never typed. */
async function sendTheForms(user: UserEvent): Promise<void> {
  await screen.findByRole('list');
  await user.clear(screen.getAllByRole('textbox')[1]!);
  const buttons = document.querySelectorAll<HTMLElement>('form [type="submit"]');
  for (const button of buttons) await user.click(button);
  await waitFor(() => expect(document.querySelectorAll('[aria-invalid="true"]')).toHaveLength(3));
}

readsInArabic('The profile of a parent', {
  role: 'PARENT',
  page: () => <ProfilePage />,
  routes,
  open: sendTheForms,
});

readsInArabic('The profile of the direction', {
  role: 'SCHOOL_ADMIN',
  page: () => <ProfilePage />,
  routes,
});

readsInArabic('The profile of a teacher', {
  role: 'TEACHER',
  page: () => <ProfilePage />,
  routes,
});

readsInArabic('The deletion of an account', {
  role: 'PARENT',
  page: () => <DeleteAccountDialog open accessToken="token" onClose={() => {}} />,
  routes: {},
});
