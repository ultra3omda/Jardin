import { screen } from '@testing-library/react';

import { readsInArabic } from '@/lib/test-utils/in-arabic';

import { DeleteAccountDialog } from './delete-account-dialog';
import { DevicesCard } from './devices-card';

readsInArabic('The devices of an account', {
  role: 'PARENT',
  page: () => <DevicesCard accessToken="token" />,
  routes: {
    '/api/users/me/sessions': () => [
      {
        id: 'unknown',
        userAgent: null,
        ip: '196.203.1.2',
        createdAt: '2026-12-01T08:00:00.000Z',
        expiresAt: '2026-12-31T08:00:00.000Z',
      },
    ],
  },
  open: () => screen.findByRole('listitem'),
});

readsInArabic('The deletion of an account', {
  role: 'PARENT',
  page: () => <DeleteAccountDialog open accessToken="token" onClose={() => {}} />,
  routes: {},
});
