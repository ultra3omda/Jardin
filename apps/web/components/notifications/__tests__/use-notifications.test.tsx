import { useQuery } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  browserTab,
  closeSchool,
  fakeSchoolApi,
  signIn,
} from '@/lib/api/__tests__/fake-school-api';
import type { AppNotification } from '@/lib/api/notifications';
import fr from '@/messages/fr/index';

import { useOpenNotification } from '../use-notifications';

vi.mock('@/i18n/routing', () => ({ usePathname: () => '/hr' }));

const LEAVE: AppNotification = {
  id: 'n1',
  type: 'SYSTEM',
  title: 'Demande de congé',
  body: 'Rym Jaziri, du 2 décembre 2026.',
  readAt: '2026-12-01T08:00:00.000Z',
  createdAt: '2026-12-01T08:00:00.000Z',
  destination: null,
};

/** The page of the contracts and the leave, and what choosing a notification does there. */
async function onTheStaffFile() {
  signIn('SCHOOL_ADMIN');
  fakeSchoolApi({});
  const Tab = browserTab();
  const readLeaves = vi.fn(async () => []);
  const { result } = renderHook(
    () => {
      useQuery({ queryKey: ['hr', 'leaves'], queryFn: readLeaves });
      return useOpenNotification();
    },
    {
      wrapper: ({ children }: { children: ReactNode }) => (
        <NextIntlClientProvider locale="fr" messages={fr}>
          <Tab>{children}</Tab>
        </NextIntlClientProvider>
      ),
    },
  );
  await waitFor(() => expect(readLeaves).toHaveBeenCalledTimes(1));
  const choose = (web: string) => act(() => result.current({ ...LEAVE, destination: { web } }));
  return { choose, readLeaves };
}

afterEach(closeSchool);

describe('choosing a notification', () => {
  it.each(['/hr', '/hr?tab=leaves'])(
    'reads the page again when it is on screen: %s',
    async (web) => {
      const { choose, readLeaves } = await onTheStaffFile();

      choose(web);

      await waitFor(() => expect(readLeaves).toHaveBeenCalledTimes(2));
    },
  );

  it('asks for nothing more when it leads to another page', async () => {
    const { choose, readLeaves } = await onTheStaffFile();

    choose('/announcements');

    await act(async () => {});
    expect(readLeaves).toHaveBeenCalledTimes(1);
  });
});
