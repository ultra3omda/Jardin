import { existsSync } from 'node:fs';
import { join } from 'node:path';

import { knownScreen } from '@/lib/notifications/routes';

// The table that the API uses for the pushes and for the list of notifications.
import { NOTIFICATION_DESTINATIONS } from '../../../../api/src/notifications/notification-destinations';

const DESTINATIONS = Object.values(NOTIFICATION_DESTINATIONS).flatMap((places) =>
  places.flatMap(({ readers, mobile }) => readers.map((reader) => ({ reader, mobile }))),
);
const SCREENS = [...new Set(DESTINATIONS.map(({ mobile }) => mobile))];

/**
 * The part of a screen that a notification is about, when the API names the screen alone: the
 * app adds it, or the screen would stay on the part that was last chosen.
 */
const PART_OPENED: Record<string, string> = { '/(app)/parent/health': '?tab=infirmary' };

describe.each(SCREENS)('the screen %s', (screen) => {
  it('exists', () => {
    // What follows the screen in the address is the tab to open.
    const [address] = screen.split('?');
    const file = join(__dirname, '../../../app', address.replace(/:\w+/, '[id]'));

    expect(existsSync(`${file}.tsx`) || existsSync(join(file, 'index.tsx'))).toBe(true);
  });

  it('is one that this app agrees to open', () => {
    const address = screen.replace(/:\w+/, 'c1');

    expect(knownScreen(address)).toBe(`${address}${PART_OPENED[address] ?? ''}`);
  });
});

it('opens the infirmary for a visit to the infirmary, not the part last chosen', () => {
  const [{ mobile }] = NOTIFICATION_DESTINATIONS.infirmary;

  expect(knownScreen(mobile)).toBe('/(app)/parent/health?tab=infirmary');
});

it('names a part for every screen of the API that has several', () => {
  // The screens whose part lives in the address (`useTabInAddress`, `FileTabs`).
  const withParts = ['/(app)/parent/health', '/(app)/manage/hr', '/(app)/manage/my-file'];
  const opened = SCREENS.map((screen) => String(knownScreen(screen)));

  for (const screen of withParts) {
    const theirs = opened.filter((address) => address.split('?')[0] === screen);
    expect(theirs.filter((address) => !address.includes('?tab='))).toEqual([]);
  }
});

it('leads parents to their own screens, and the team to those it works with', () => {
  const madeForTheOthers = DESTINATIONS.filter(({ reader, mobile }) =>
    mobile.startsWith(reader === 'PARENT' ? '/(app)/manage/' : '/(app)/parent/'),
  );

  expect(madeForTheOthers).toEqual([]);
});

it.each([
  ['added to the server after this version of the app', '/(app)/parent/bus'],
  ['of another application', 'https://example.org/(app)/life'],
  ['that is not a conversation', '/(app)/messages/c1/../../manage/finance'],
  ['left out', undefined],
  ['of another type', 12],
])('stays in the list for a screen %s', (_what, screen) => {
  expect(knownScreen(screen)).toBeNull();
});
