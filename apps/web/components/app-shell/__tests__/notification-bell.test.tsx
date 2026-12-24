import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, it, vi } from 'vitest';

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

import { NotificationBell } from '../notification-bell';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

type Fake = ReturnType<typeof fakeNotifications>;

function showBell(notifications: Fake) {
  signIn('PARENT');
  const requested = fakeSchoolApi(notifications.routes);
  render(
    <NextIntlClientProvider locale="fr" messages={fr}>
      <button type="button">Avant la cloche</button>
      <NotificationBell />
    </NextIntlClientProvider>,
    { wrapper: browserTab() },
  );
  return { user: userEvent.setup(), requested };
}

const bell = () => screen.getByRole('button', { name: /^Notifications/ });
const panel = () => screen.queryByRole('region', { name: 'Notifications' });
const row = (title: string) => within(panel()!).getByRole('link', { name: new RegExp(title) });

afterEach(() => {
  closeSchool();
  useToastStore.getState().clear();
});

describe('NotificationBell', () => {
  it('says how many notifications are waiting', async () => {
    showBell(fakeNotifications(['Fermeture', 'Réunion', 'Sortie'], ['Sortie']));
    await waitFor(() => expect(bell()).toHaveAccessibleName('Notifications (2 non lues)'));
  });

  it('opens the latest ones; a chosen one is read, and leads to what it is about', async () => {
    const notifications = fakeNotifications(['Fermeture', 'Réunion']);
    const { user } = showBell(notifications);
    await user.click(bell());
    expect(bell()).toHaveAttribute('aria-expanded', 'true');
    expect(await screen.findByText('Fermeture')).toBeInTheDocument();
    expect(row('Fermeture')).toHaveAccessibleName(/Non lue/);
    expect(row('Fermeture')).toHaveAttribute('href', '/announcements');

    await user.click(row('Fermeture'));

    // The panel would hide the page that has just opened.
    expect(panel()).toBeNull();
    await waitFor(() => expect(bell()).toHaveAccessibleName('Notifications (1 non lue)'));
    expect(notifications.unread()).toBe(1);
    await user.click(bell());
    await waitFor(() => expect(row('Fermeture')).not.toHaveAccessibleName(/Non lue/));
    expect(row('Réunion')).toHaveAccessibleName(/Non lue/);
  });

  it('reads one that leads nowhere without closing the others', async () => {
    const { user } = showBell(fakeNotifications([LEADS_NOWHERE, 'Réunion']));
    await user.click(bell());
    const information = await screen.findByRole('button', { name: /Information/ });

    await user.click(information);

    expect(information).not.toHaveAccessibleName(/Non lue/);
    expect(row('Réunion')).toBeInTheDocument();
  });

  it('marks them all as read', async () => {
    const { user } = showBell(fakeNotifications(['Fermeture', 'Réunion']));
    await user.click(bell());
    await user.click(await screen.findByRole('button', { name: 'Tout marquer comme lu' }));

    await waitFor(() => expect(bell()).toHaveAccessibleName('Notifications'));
    expect(screen.queryByText('Non lue')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Tout marquer comme lu' })).toBeNull();
  });

  it('gives the mark back, and says so, when the server refuses it', async () => {
    const notifications = fakeNotifications(['Fermeture']);
    notifications.server.refusesToMark = true;
    const { user } = showBell(notifications);
    await user.click(bell());
    await screen.findByText('Fermeture');

    await user.click(row('Fermeture'));

    await waitFor(() => expect(useToastStore.getState().toasts).toHaveLength(1));
    expect(useToastStore.getState().toasts[0].variant).toBe('error');
    await user.click(bell());
    await waitFor(() => expect(row('Fermeture')).toHaveAccessibleName(/Non lue/));
  });

  it('does not take a failure for an empty list', async () => {
    const notifications = fakeNotifications(['Fermeture']);
    notifications.server.isDown = true;
    const { user } = showBell(notifications);
    await user.click(bell());

    expect(await screen.findByRole('alert')).toHaveTextContent('charger les notifications');
    expect(screen.queryByText(/Aucune notification/)).toBeNull();

    notifications.server.isDown = false;
    await user.click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(await screen.findByText('Fermeture')).toBeInTheDocument();
  });

  it('closes on Escape and gives the focus back to the bell', async () => {
    const { user } = showBell(fakeNotifications(['Fermeture']));
    await user.click(bell());
    await screen.findByText('Fermeture');
    await user.tab();
    expect(panel()).toContainElement(document.activeElement as HTMLElement);

    await user.keyboard('{Escape}');

    expect(panel()).toBeNull();
    expect(bell()).toHaveFocus();
  });

  it('closes once the focus or the pointer goes elsewhere', async () => {
    const { user } = showBell(fakeNotifications([]));
    await user.click(bell());
    expect(await screen.findByText(/Aucune notification/)).toBeInTheDocument();
    await user.tab({ shift: true });
    expect(screen.getByRole('button', { name: 'Avant la cloche' })).toHaveFocus();
    expect(panel()).toBeNull();

    await user.click(bell());
    expect(panel()).toBeInTheDocument();
    await user.click(document.body);
    expect(panel()).toBeNull();
  });
});
