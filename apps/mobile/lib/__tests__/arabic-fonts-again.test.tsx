/**
 * Arabic files that did not come are asked for again when something may have changed: once each
 * time, never twice at once, and nothing is watched once they are there.
 */
import { loadAsync } from 'expo-font';
import { AppState, Platform, Text } from 'react-native';

import { useArabicFonts } from '@/lib/arabic-fonts';
import { setAppLanguage, type AppLanguage } from '@/lib/i18n';
import { moveAppTo } from '@/lib/test-utils/app-state';
import {
  closeBrowserWindow,
  openBrowserWindow,
  type BrowserWindow,
} from '@/lib/test-utils/browser-events';
import { fontFiles, holdFontFiles } from '@/lib/test-utils/font-files';
import { render, type Screen } from '@/lib/test-utils/render';

jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-font', () => ({ loadAsync: jest.fn() }));

const fetchFiles = jest.mocked(loadAsync);
const THERE = 'the Arabic faces are there';

const Page = () => <Text>{useArabicFonts().areThere ? THERE : 'not yet'}</Text>;
const openPage = () => render(<Page />);

const switchTo = (screen: Screen, language: AppLanguage) =>
  screen.run(async () => {
    await setAppLanguage(language);
  });

beforeEach(holdFontFiles);

afterEach(async () => {
  jest.restoreAllMocks();
  await setAppLanguage('fr');
});

describe('files that did not come', () => {
  beforeEach(async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    await setAppLanguage('ar');
  });

  /** A page in Arabic whose files have just failed. */
  async function openWithoutThem(): Promise<Screen> {
    const screen = await openPage();
    await screen.run(() => fontFiles.fail(new Error('offline')));
    return screen;
  }

  const EVENTS: [string, (screen: Screen) => Promise<void>][] = [
    [
      'the app is in Arabic again',
      async (screen) => {
        await switchTo(screen, 'fr');
        await switchTo(screen, 'ar');
      },
    ],
    [
      'the app comes back to the screen',
      async () => {
        await moveAppTo('background');
        await moveAppTo('active');
      },
    ],
  ];

  it('are not asked for again as long as nothing happens', async () => {
    const screen = await openWithoutThem();

    await screen.settle();

    expect(fetchFiles).toHaveBeenCalledTimes(1);
  });

  it.each(EVENTS)('are asked for once more when %s, and used', async (_when, happen) => {
    const screen = await openWithoutThem();

    await happen(screen);
    expect(fetchFiles).toHaveBeenCalledTimes(2);

    await screen.run(() => fontFiles.arrive());
    expect(screen.shows(THERE)).toBe(true);
  });

  it.each(EVENTS)('are asked for one time each time %s, never in a loop', async (_when, happen) => {
    const screen = await openWithoutThem();

    await happen(screen);
    await screen.run(() => fontFiles.fail(new Error('offline')));
    expect(fetchFiles).toHaveBeenCalledTimes(2);

    await happen(screen);
    await screen.run(() => fontFiles.fail(new Error('offline')));
    expect(fetchFiles).toHaveBeenCalledTimes(3);
  });

  it.each(EVENTS)('are not asked for twice at once (%s)', async (_when, happen) => {
    const screen = await openPage();

    await happen(screen);

    expect(fetchFiles).toHaveBeenCalledTimes(1);
  });

  it('are not asked for when the app only leaves the screen', async () => {
    await openWithoutThem();

    await moveAppTo('background');

    expect(fetchFiles).toHaveBeenCalledTimes(1);
  });

  it('are left alone once Arabic is left', async () => {
    const screen = await openWithoutThem();
    await switchTo(screen, 'fr');

    await moveAppTo('active');

    expect(fetchFiles).toHaveBeenCalledTimes(1);
  });
});

describe('a browser whose network returns', () => {
  let browser: BrowserWindow;

  beforeEach(async () => {
    jest.replaceProperty(Platform, 'OS', 'web');
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    browser = openBrowserWindow();
    await setAppLanguage('ar');
  });

  afterEach(closeBrowserWindow);

  const networkReturns = (screen: Screen) => screen.run(() => browser.happen('online'));

  it('asks once more for the files that did not come', async () => {
    const screen = await openPage();
    await screen.run(() => fontFiles.fail(new Error('offline')));

    await networkReturns(screen);
    expect(fetchFiles).toHaveBeenCalledTimes(2);

    await screen.run(() => fontFiles.arrive());
    expect(screen.shows(THERE)).toBe(true);
  });

  it('watches the network no longer once they are there', async () => {
    const screen = await openPage();
    expect(browser.listeners()).toBe(1);

    await screen.run(() => fontFiles.arrive());
    expect(browser.listeners()).toBe(0);

    await networkReturns(screen);
    await moveAppTo('active');
    expect(fetchFiles).toHaveBeenCalledTimes(1);
  });

  it('watches the network no longer once the page is gone', async () => {
    const screen = await openPage();

    screen.unmount();

    expect(browser.listeners()).toBe(0);
  });
});

it('watches nothing in the other languages', async () => {
  const watch = jest.mocked(AppState.addEventListener);
  watch.mockClear();

  await openPage();

  expect(watch).not.toHaveBeenCalled();
});
