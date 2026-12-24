import { screen } from '@testing-library/react';

import { NotificationBell } from '@/components/app-shell/notification-bell';
import { readsInArabic } from '@/lib/test-utils/in-arabic';

import NotificationsPage from '../page';

const DAY_MS = 24 * 60 * 60 * 1000;
const notification = (id: string, daysAgo: number, rest: Record<string, unknown> = {}) => ({
  id,
  type: 'ANNOUNCEMENT',
  title: 'إعلان جديد',
  body: 'اجتماع الأولياء يوم الخميس',
  destination: { web: '/announcements' },
  readAt: null,
  createdAt: new Date(Date.now() - daysAgo * DAY_MS).toISOString(),
  ...rest,
});

const page = {
  role: 'PARENT',
  page: () => <NotificationsPage />,
  routes: {
    '/api/notifications/unread-count': () => ({ count: 2 }),
    '/api/notifications': ({ searchParams }: URL) =>
      searchParams.get('unreadOnly') === 'true'
        ? { items: [], total: 0, unreadCount: 2 }
        : {
            items: [
              notification('n1', 0),
              notification('n2', 0.1, { destination: null }),
              notification('n3', 3, { readAt: '2026-10-20T08:00:00.000Z' }),
            ],
            total: 60,
            unreadCount: 2,
          },
  },
} as const;

readsInArabic('The notifications', page);

readsInArabic('The notifications, none of them unread', {
  ...page,
  open: async (user) => {
    await user.click(screen.getAllByRole('button')[1] as HTMLElement);
  },
});

readsInArabic('The latest notifications, under the bell', {
  ...page,
  page: () => <NotificationBell />,
  opensAnyway: true,
  open: async (user) => {
    await user.click(screen.getByRole('button'));
    await screen.findByRole('region');
  },
});
