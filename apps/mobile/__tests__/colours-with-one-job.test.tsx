/**
 * A colour has one job. What is not read yet is in the colour that acts, never in red; a mark is
 * in ink; the state of an appointment takes the colours of its meaning.
 */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import { StyleSheet, type TextStyle, type ViewStyle } from 'react-native';

import { ThemeProvider, buildTheme, semantic, statusColors } from '@klasso/ui-mobile';
import { StatusBadge } from '@/components/appointments/status-badge';
import { Mark } from '@/components/grades/mark';
import { NotificationRow } from '@/components/notifications/notification-row';
import type { AppNotification } from '@/lib/api/notifications';
import '@/lib/i18n';
import { lastTime } from '@/lib/messaging/last-time';
import { render, type Screen } from '@/lib/test-utils/render';

const SCHOOL = buildTheme('#7c3aed');

const NOTIFICATION: AppNotification = {
  id: 'n1',
  type: 'INVOICE',
  title: 'Nouvelle facture',
  body: 'À régler avant la fin du mois.',
  readAt: null,
  createdAt: new Date().toISOString(),
  destination: null,
};

/** What is painted behind something. The frame of an icon is see-through: it paints nothing. */
const backgrounds = (screen: Screen) =>
  screen.root
    .findAll((node) => typeof node.type === 'string')
    .map((node) => StyleSheet.flatten(node.props.style as ViewStyle)?.backgroundColor)
    .filter((color): color is string => typeof color === 'string' && color !== 'transparent');

describe('a notification', () => {
  it('not read yet has a dot in the colour of the school, on a white card', async () => {
    const screen = await render(
      <ThemeProvider value={SCHOOL}>
        <NotificationRow notification={NOTIFICATION} />
      </ThemeProvider>,
    );

    expect(backgrounds(screen)).toEqual([semantic.card, semantic.sunken, SCHOOL.primary]);
  });

  it('that was read has no dot, and no colour for its kind', async () => {
    const screen = await render(
      <NotificationRow notification={{ ...NOTIFICATION, readAt: NOTIFICATION.createdAt }} />,
    );

    expect(backgrounds(screen)).toEqual([semantic.card, semantic.sunken]);
  });
});

describe('a mark', () => {
  it.each([4, 10, 13, 19])('of %d out of 20 is written in ink', async (value) => {
    const screen = await render(<Mark value={value} />);

    const [text] = screen.root.findAll((node) => node.type === 'Text');
    expect(StyleSheet.flatten(text?.props.style as TextStyle).color).toBe(semantic.text);
  });
});

describe('the state of an appointment', () => {
  it.each([
    ['REQUESTED', 'Demandé', 'info'],
    ['CONFIRMED', 'Confirmé', 'positive'],
    ['NO_SHOW', 'Absent au rendez-vous', 'caution'],
    ['COMPLETED', 'Passé', 'neutral'],
    ['CANCELLED', 'Annulé', 'neutral'],
  ] as const)('%s reads « %s », with the colours of its meaning', async (status, word, role) => {
    const screen = await render(<StatusBadge status={status} />);

    const chip = screen.byRole('text', word);
    expect(StyleSheet.flatten(chip.props.style as ViewStyle).backgroundColor).toBe(
      statusColors[role].bg,
    );
  });
});

describe('when the last message of a conversation came', () => {
  const NOW = new Date('2026-03-12T10:00:00.000Z');
  beforeEach(() => jest.useFakeTimers({ now: NOW }));
  afterEach(() => jest.useRealTimers());

  it.each([
    ['2026-03-12T08:05:00.000Z', '09:05'],
    ['2026-03-10T08:05:00.000Z', 'mardi'],
    ['2026-03-06T08:05:00.000Z', 'vendredi'],
    ['2026-03-05T08:05:00.000Z', '05/03'],
  ])('%s reads « %s »', (instant, text) => {
    expect(lastTime(instant, 'Africa/Tunis')).toBe(text);
  });
});
