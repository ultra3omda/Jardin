import { screen, waitFor } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { expect } from 'vitest';

import { useAuthStore } from '@/lib/auth/use-auth-store';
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

/** The page prints the name of whoever reads it: theirs is written in Arabic letters. */
function profileOfAnArabicReader() {
  useAuthStore.setState(({ user }) => ({
    user: user && { ...user, firstName: 'أمين', lastName: 'بن علي' },
  }));
  return <ProfilePage />;
}

/** Sends the two forms as they are: the name is emptied, the passwords were never typed. */
async function sendTheForms(user: UserEvent): Promise<void> {
  // The channels and the devices: the page now waits for both before it is read.
  await screen.findAllByRole('list');
  await user.clear(screen.getAllByRole('textbox')[1]!);
  const buttons = document.querySelectorAll<HTMLElement>('form [type="submit"]');
  for (const button of buttons) await user.click(button);
  await waitFor(() => expect(document.querySelectorAll('[aria-invalid="true"]')).toHaveLength(3));
}

readsInArabic('The profile of a parent', {
  role: 'PARENT',
  page: profileOfAnArabicReader,
  routes,
  open: sendTheForms,
});

readsInArabic('The profile of the direction', {
  role: 'SCHOOL_ADMIN',
  page: profileOfAnArabicReader,
  routes,
});

readsInArabic('The profile of a teacher', {
  role: 'TEACHER',
  page: profileOfAnArabicReader,
  routes,
});

readsInArabic('The deletion of an account', {
  role: 'PARENT',
  page: () => <DeleteAccountDialog open accessToken="token" onClose={() => {}} />,
  routes: {},
});
