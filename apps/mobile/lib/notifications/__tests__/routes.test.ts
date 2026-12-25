import { existsSync } from 'node:fs';
import { join } from 'node:path';

import { knownScreen } from '@/lib/notifications/routes';

// The table that the API uses for the pushes and for the list of notifications.
import { NOTIFICATION_DESTINATIONS } from '../../../../api/src/notifications/notification-destinations';

const DESTINATIONS = Object.values(NOTIFICATION_DESTINATIONS).flatMap((places) =>
  places.flatMap(({ readers, mobile }) => readers.map((reader) => ({ reader, mobile }))),
);
const SCREENS = [...new Set(DESTINATIONS.map(({ mobile }) => mobile))];

describe.each(SCREENS)('the screen %s', (screen) => {
  it('exists', () => {
    // What follows the screen in the address is the tab to open.
    const [address] = screen.split('?');
    const file = join(__dirname, '../../../app', address.replace(/:\w+/, '[id]'));

    expect(existsSync(`${file}.tsx`) || existsSync(join(file, 'index.tsx'))).toBe(true);
  });

  it('is one that this app agrees to open', () => {
    const address = screen.replace(/:\w+/, 'c1');

    expect(knownScreen(address)).toBe(address);
  });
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
