/**
 * An icon is several native views: a list that renders again must not draw again those that did
 * not change. The two screens that place an icon with a style are looked at too, since a style
 * written in the line is a new one each time.
 */
import type { ReactElement } from 'react';

import { Icon, ThemeProvider, buildTheme, type IconName } from '@klasso/ui-mobile';
import { ICON_DRAWINGS } from '@klasso/ui-mobile/src/components/icon-drawings';
import { AnnouncementsCard } from '@/components/dashboard/announcements-card';
import { HealthRecordCard } from '@/components/health/health-record-card';
import type { HealthRecord } from '@/lib/api/health';
import { render } from '@/lib/test-utils/render';

jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));

const RECORD: HealthRecord = {
  id: 'record-1',
  studentId: 'student-1',
  studentName: 'Yasmine Trabelsi',
  allergies: 'Arachides',
  createdAt: '2026-12-01T08:00:00.000Z',
  updatedAt: '2026-12-01T08:00:00.000Z',
};

/** Counts how many times the drawing of this meaning is asked for. */
function drawingsOf(name: IconName): jest.Mock {
  const drawn = jest.fn(() => null);
  jest.replaceProperty(ICON_DRAWINGS as Record<IconName, unknown>, name, drawn);
  return drawn;
}

afterEach(() => jest.restoreAllMocks());

it.each<[string, IconName, () => ReactElement]>([
  ['an icon', 'bell', () => <Icon name="bell" size={24} tone="muted" label="Notifications" />],
  [
    'an announcement of the first screen',
    'megaphone',
    () => <AnnouncementsCard announcements={[{ title: 'Sortie au musée', date: '12/01' }]} />,
  ],
  ['what to know of a pupil', 'alert', () => <HealthRecordCard record={RECORD} />],
])('%s is drawn once when what is around it renders again', async (_, name, element) => {
  const drawn = drawingsOf(name);
  const screen = await render(element());
  expect(drawn).toHaveBeenCalledTimes(1);

  await screen.update(element());

  expect(drawn).toHaveBeenCalledTimes(1);
});

it('is drawn again when it changes, or when the school changes its colour', async () => {
  const drawn = drawingsOf('bell');
  const inSchool = (colour: string, size: number) => (
    <ThemeProvider value={buildTheme(colour)}>
      <Icon name="bell" size={size} tone="action" />
    </ThemeProvider>
  );
  const screen = await render(inSchool('#0f172a', 20));

  await screen.update(inSchool('#0f172a', 24));
  await screen.update(inSchool('#6d3fc4', 24));

  const asked = drawn.mock.calls.map(([{ size, color }]) => ({ size, color }));
  expect(asked[0]).toEqual({ size: 20, color: buildTheme('#0f172a').primaryText });
  expect(asked).toContainEqual({ size: 24, color: buildTheme('#0f172a').primaryText });
  expect(asked.at(-1)).toEqual({ size: 24, color: buildTheme('#6d3fc4').primaryText });
});
