/** The management menu, and the headers of every group of pages, in another language. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import type { ReactElement } from 'react';

import ClassesLayout from '@/app/(app)/classes/_layout';
import ManageLayout from '@/app/(app)/manage/_layout';
import ManageHubScreen from '@/app/(app)/manage/index';
import MessagesLayout from '@/app/(app)/messages/_layout';
import PedagogyLayout from '@/app/(app)/pedagogy/_layout';
import StudentsLayout from '@/app/(app)/students/_layout';
import { router } from '@/lib/test-utils/expo-router-mock';
import { latinWordsOn } from '@/lib/test-utils/latin-words';
import { DIRECTION, backToFrench, openFor } from './support/in-language';

const openIn = (language: string, page: ReactElement) =>
  openFor({ language, user: DIRECTION }, page, {});

afterEach(backToFrench);

describe('the management menu', () => {
  it('is written in Arabic, its domains and its pages', async () => {
    const screen = await openIn('ar', <ManageHubScreen />);

    expect(latinWordsOn(screen)).toEqual([]);
    expect(screen.texts()).toContain('الحياة المدرسية');
    // What a tool holds is no longer written under its name: a screen reader still says it.
    expect(screen.texts()).not.toContain('خطوط الحافلات والسائقون');
    expect(screen.byRole('button', 'النقل').props.accessibilityHint).toBe(
      'خطوط الحافلات والسائقون',
    );
  });

  it('opens the page touched', async () => {
    const screen = await openIn('en', <ManageHubScreen />);

    await screen.press('Cash desk');

    expect(router.push).toHaveBeenCalledWith('/(app)/manage/caisse', expect.anything());
  });

  it('gives each domain a title that a screen reader can jump to', async () => {
    const screen = await openIn('es', <ManageHubScreen />);

    // The title of the page, its seven domains, then the pages of the person.
    expect(screen.allByRole('header')).toHaveLength(9);
  });
});

describe('the headers', () => {
  it.each([
    ['of the management pages', <ManageLayout key="manage" />],
    ['of the classes', <ClassesLayout key="classes" />],
    ['of the lessons', <PedagogyLayout key="pedagogy" />],
    ['of the pupils', <StudentsLayout key="students" />],
    ['of the messages', <MessagesLayout key="messages" />],
  ])('%s are written in Arabic', async (_name, layout) => {
    const screen = await openIn('ar', layout);

    expect(screen.allByRole('header').length).toBeGreaterThan(0);
    expect(latinWordsOn(screen)).toEqual([]);
  });

  it('name a page as the menu does', async () => {
    const menu = await openIn('fr', <ManageHubScreen />);
    const names = menu
      .allByRole('button')
      .map(({ props }) => props.accessibilityLabel ?? props['aria-label']);
    menu.unmount();

    const headers = await openIn('fr', <ManageLayout />);

    // These are pages of other folders, and « Mon dossier » is for the rest of the team.
    const ELSEWHERE = [
      'Notes et devoirs',
      'Journal',
      'Absences et présences',
      'Calendrier',
      'Profil',
    ];
    const inTheFolder = names.filter((name) => !ELSEWHERE.includes(String(name)));
    expect(names).toHaveLength(23);
    expect(headers.texts().filter((title) => title !== 'Mon dossier')).toEqual([
      'Gestion',
      ...inTheFolder,
    ]);
  });
});
