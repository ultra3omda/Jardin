import { fireEvent, screen } from '@testing-library/react';

import { Toaster } from '@/components/ui/toaster';
import { refuse } from '@/lib/api/__tests__/fake-school-api';
import { readsInArabic } from '@/lib/test-utils/in-arabic';

import AdminAnalyticsPage from '../analytics/page';
import { aDemoRequest } from '../demo/__tests__/a-demo-request';
import AdminDemoPage from '../demo/page';
import AdminOverviewPage from '../page';
import { FIGURES, SPREAD } from './platform-figures';

const platform = { role: 'SUPER_ADMIN', inKindergarten: false } as const;
const OVERVIEW = '/api/admin/overview';
const ANALYTICS = '/api/admin/analytics';
const REQUESTS = '/api/admin/demo-requests';

/** Without a Latin letter: an address the public form accepts always has some. */
const request = (overrides: Parameters<typeof aDemoRequest>[0] = {}) =>
  aDemoRequest({
    firstName: 'لينا',
    lastName: 'الطرابلسي',
    schoolName: 'الزيتون',
    email: '30@10.9',
    message: 'نفتح في سبتمبر.',
    ...overrides,
  });
/** The oldest requests hold little more than an address. */
const NOTHING_ELSE = {
  firstName: null,
  lastName: null,
  phone: null,
  studentsCount: null,
  message: null,
  locale: null,
};

readsInArabic('The dashboard of the platform', {
  ...platform,
  page: () => <AdminOverviewPage />,
  routes: { [OVERVIEW]: () => FIGURES },
});

readsInArabic('The analytics of the platform', {
  ...platform,
  page: () => <AdminAnalyticsPage />,
  routes: { [OVERVIEW]: () => FIGURES, [ANALYTICS]: () => SPREAD },
});

readsInArabic('The analytics of the platform, without its revenue', {
  ...platform,
  page: () => <AdminAnalyticsPage />,
  routes: { [OVERVIEW]: () => refuse(503), [ANALYTICS]: () => SPREAD },
});

const requests = {
  ...platform,
  page: () => (
    <>
      <AdminDemoPage />
      <Toaster />
    </>
  ),
};

readsInArabic('The demo requests, one just followed up', {
  ...requests,
  routes: {
    [REQUESTS]: () => [
      request(),
      request({ requestId: 'r2', ...NOTHING_ELSE }),
      request({ requestId: 'r3', studentsCount: '500+', message: 'نفتح في سبتمبر. '.repeat(20) }),
    ],
    [`${REQUESTS}/r1/status`]: () => request({ status: 'SCHEDULED' }),
  },
  open: async () => {
    fireEvent.change(screen.getAllByRole('combobox')[0]!, { target: { value: 'SCHEDULED' } });
    await screen.findByRole('status');
  },
});
