import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { NotificationBell } from '@/components/app-shell/notification-bell';
import {
  fakeNotifications,
  LEADS_NOWHERE,
} from '@/components/notifications/__tests__/fake-notifications';
import {
  browserTab,
  closeSchool,
  fakeSchoolApi,
  signIn,
} from '@/lib/api/__tests__/fake-school-api';
import { useToastStore } from '@/lib/ui/use-toast';
import fr from '@/messages/fr/index';

import { NotificationsClient } from './notifications-client';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

function openPage(notifications: ReturnType<typeof fakeNotifications>) {
  signIn('PARENT');
  fakeSchoolApi(notifications.routes);
  render(
    <NextIntlClientProvider locale="fr" messages={fr}>
      <NotificationBell />
      <NotificationsClient />
    </NextIntlClientProvider>,
    { wrapper: browserTab() },
  );
  return userEvent.setup();
}

const row = (title: string) => screen.getByRole('link', { name: new RegExp(title) });
const titles = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, index) => `Annonce ${from + index}`);

afterEach(() => {
  closeSchool();
  useToastStore.getState().clear();
});

describe('the page of the notifications', () => {
  it('reads one, there and in the bell', async () => {
    const user = openPage(fakeNotifications(['Fermeture', 'Réunion']));
    expect(await screen.findByText('Fermeture')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Non lues (2)' })).toBeInTheDocument();

    await user.click(row('Fermeture'));

    await waitFor(() => expect(row('Fermeture')).not.toHaveAccessibleName(/Non lue\./));
    expect(await screen.findByRole('button', { name: 'Notifications (1 non lue)' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Non lues (1)' })).toBeInTheDocument();
  });

  it('leads to what each one is about', async () => {
    openPage(fakeNotifications(['Fermeture']));

    expect(await screen.findByRole('link', { name: /Fermeture/ })).toHaveAttribute(
      'href',
      '/announcements',
    );
  });

  it('still lets one that leads nowhere be read', async () => {
    const notifications = fakeNotifications([LEADS_NOWHERE]);
    const user = openPage(notifications);
    const information = await screen.findByRole('button', { name: /Information/ });

    await user.click(information);

    await waitFor(() => expect(notifications.unread()).toBe(0));
    expect(screen.queryByRole('link', { name: /Information/ })).not.toBeInTheDocument();
  });

  it('can show the unread ones only', async () => {
    const user = openPage(fakeNotifications(['Fermeture', 'Réunion'], ['Réunion']));
    await screen.findByText('Réunion');

    await user.click(screen.getByRole('button', { name: 'Non lues (1)' }));

    await waitFor(() => expect(screen.queryByText('Réunion')).toBeNull());
    expect(screen.getByText('Fermeture')).toBeInTheDocument();
  });

  it('adds the older ones to the list, without emptying it meanwhile', async () => {
    const user = openPage(fakeNotifications(titles(10, 34)));
    expect(await screen.findByText('Annonce 29')).toBeInTheDocument();
    expect(screen.queryByText('Annonce 30')).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Afficher les plus anciennes' }));

    expect(screen.getByText('Annonce 10')).toBeInTheDocument();
    expect(await screen.findByText('Annonce 34')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Afficher les plus anciennes' })).toBeNull();
  });

  it('marks them all as read', async () => {
    const user = openPage(fakeNotifications(['Fermeture', 'Réunion']));
    await user.click(await screen.findByRole('button', { name: 'Tout marquer comme lu' }));

    expect(await screen.findByRole('button', { name: 'Notifications' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Tout marquer comme lu' })).toBeNull();
  });

  it('does not take a failure for an empty list', async () => {
    const notifications = fakeNotifications(['Fermeture']);
    notifications.server.isDown = true;
    const user = openPage(notifications);
    expect(await screen.findByRole('alert')).toHaveTextContent('charger les notifications');

    notifications.server.isDown = false;
    await user.click(screen.getByRole('button', { name: 'Réessayer' }));

    expect(await screen.findByText('Fermeture')).toBeInTheDocument();
  });
});
