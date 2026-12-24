/** The sections of the app: a list, and the pages that open over it. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import { readdirSync } from 'node:fs';
import path from 'node:path';

import { getReactNavigationConfig } from 'expo-router/build/getReactNavigationConfig';
import { getRoutes } from 'expo-router/build/getRoutes';
import { getStateFromPath } from 'expo-router/build/fork/getStateFromPath';
import { inMemoryContext } from 'expo-router/build/testing-library/context-stubs';
import type { ComponentType } from 'react';
import { Platform, View } from 'react-native';

import * as bulletin from '@/app/(app)/bulletin/_layout';
import * as classes from '@/app/(app)/classes/_layout';
import * as commercial from '@/app/(app)/commercial/_layout';
import * as manage from '@/app/(app)/manage/_layout';
import * as messages from '@/app/(app)/messages/_layout';
import * as pedagogy from '@/app/(app)/pedagogy/_layout';
import * as students from '@/app/(app)/students/_layout';
import { pageHeader } from '@/components/ui/page-header';
import { useAuthStore } from '@/lib/auth/store';
import { FAMILY_PAGES } from '@/lib/family-pages';
import i18n from '@/lib/i18n';
import { Stack, router, visit } from '@/lib/test-utils/expo-router-mock';
import { render } from '@/lib/test-utils/render';
import { SCHOOL, TEACHER } from '@/lib/test-utils/sessions';

/** Those with a list that the others come over. */
const WITH_A_LIST = { classes, commercial, manage, messages, pedagogy, students };
const SECTIONS = { ...WITH_A_LIST, bulletin };

const pagesOf = (section: string) =>
  readdirSync(path.join(__dirname, '../app/(app)', section), { recursive: true })
    .map((file) => String(file).replace(/\\/g, '/'))
    .filter((file) => file.endsWith('.tsx') && file !== '_layout.tsx')
    .map((file) => file.replace(/\.tsx$/, ''));

/** The pages that the app piles up when it is opened at this address of the section. */
function piledUpAt(address: string, section: string, layout: object): string[] {
  const Page = () => null;
  const pages = Object.fromEntries(pagesOf(section).map((page) => [page, Page]));
  const routes = getRoutes(inMemoryContext({ ...pages, _layout: layout }), { skipGenerated: true });
  if (!routes) throw new Error('The router found no page');
  const state = getStateFromPath(address, getReactNavigationConfig(routes, true));
  return state?.routes.map(({ name }) => name) ?? [];
}

beforeAll(() => i18n.changeLanguage('fr'));

beforeEach(() => {
  visit('/');
  useAuthStore.setState({ user: TEACHER, tenant: SCHOOL });
});

afterEach(() => {
  jest.restoreAllMocks();
  useAuthStore.setState({ user: null, tenant: null });
});

describe.each(Object.entries(WITH_A_LIST))('A page of %s', (section, layout) => {
  const pages = pagesOf(section).filter((page) => page !== 'index');

  it.each(pages)('opened by its address, as after a reload, has the list behind it: %s', (page) => {
    const address = `/${page.replace(/\/index$/, '').replace('[id]', '42')}`;

    expect(piledUpAt(address, section, layout)).toEqual(['index', page]);
  });
});

/** What the section says of its pages, by their names. */
async function namesOfThePages(Layout: ComponentType): Promise<Record<string, string>> {
  const Screen = jest.spyOn(Stack, 'Screen');
  await render(<Layout />);
  return Object.fromEntries(
    Screen.mock.calls.map(([{ name = '', options }]) => [name, options?.title ?? '']),
  );
}

// An iPhone writes the name of the page before next to the arrow that leads back to it.
it.each(Object.entries(SECTIONS))('every page of %s has a name', async (section, layout) => {
  const role = section === 'commercial' ? 'COMMERCIAL' : 'SCHOOL_ADMIN';
  useAuthStore.setState({ user: { ...TEACHER, role } });

  const names = await namesOfThePages(layout.default);

  expect(Object.keys(names).sort()).toEqual(pagesOf(section).sort());
  expect(Object.values(names)).not.toContain('');
});

it('every page for parents has a name', () => {
  expect(FAMILY_PAGES.map(({ page }) => page).sort()).toEqual(pagesOf('parent').sort());
});

it('a section is called as its tab is, in the words of the school', async () => {
  useAuthStore.setState({ tenant: { ...SCHOOL, type: 'KINDERGARTEN' } });

  expect((await namesOfThePages(classes.default)).index).toBe('Groupes');
});

describe('The way back', () => {
  /** `canGoBack`: a page of the same section is behind this one. */
  const headerOf = (canGoBack: boolean) => (
    <View>{pageHeader('Élève').headerLeft({ canGoBack })}</View>
  );

  it('is drawn by the system between two pages of a section', async () => {
    const screen = await render(headerOf(true));

    expect(screen.allByRole('button')).toEqual([]);
  });

  it('is drawn by the app on the first page of a section', async () => {
    const screen = await render(headerOf(false));

    await screen.press('Retour');

    expect(router.back).toHaveBeenCalledTimes(1);
  });

  it('is named in the language of the reader, in a browser', async () => {
    jest.replaceProperty(Platform, 'OS', 'web');
    const screen = await render(headerOf(true));

    await screen.press('Retour');

    expect(router.back).toHaveBeenCalledTimes(1);
  });
});
