/** In a browser, a page made of texts alone is read to its end with the keyboard too. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import type { ReactElement } from 'react';
import { ScrollView } from 'react-native';

import AnnouncementsScreen from '@/app/(app)/messages/announcements';
import ParentHomeworkScreen from '@/app/(app)/parent/homework';
import ParentObservationsScreen from '@/app/(app)/parent/observations';
import ParentPaymentsScreen from '@/app/(app)/parent/payments';
import { PARENT } from '@/lib/test-utils/sessions';
import { backToFrench, listOf, openFor } from './support/in-language';

/** The first render of a file loads React Native itself, which is slow on a cold cache. */
jest.setTimeout(60_000);

const PAGES: [name: string, page: ReactElement, list: string][] = [
  ['the announcements', <AnnouncementsScreen />, 'GET /api/announcements'],
  ['the homework of a family', <ParentHomeworkScreen />, 'GET /api/homework/my-children'],
  ['the observations of a family', <ParentObservationsScreen />, 'GET /api/observations/feed'],
  ['the payments of a family', <ParentPaymentsScreen />, 'GET /api/billing/my-invoices'],
];

afterEach(backToFrench);

it.each(PAGES)('%s can be reached, then scrolled', async (_name, page, list) => {
  const screen = await openFor({ language: 'fr', user: PARENT }, page, { [list]: () => listOf() });

  expect(screen.root.findByType(ScrollView).props.tabIndex).toBe(0);
});
