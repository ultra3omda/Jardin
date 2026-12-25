import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Platform } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';

import { hideLaunchScreen } from '../launch-screen';

jest.mock('expo-splash-screen', () => ({ hideAsync: jest.fn(() => Promise.resolve()) }));

const PAGE = readFileSync(join(__dirname, '..', '..', 'public', 'index.html'), 'utf8');

afterEach(() => {
  jest.clearAllMocks();
  jest.restoreAllMocks();
  Reflect.deleteProperty(globalThis, 'document');
});

/** A page of a browser that holds the elements of public/index.html, by their id. */
function openPage() {
  const ids = [...PAGE.matchAll(/ id="([^"]+)"/g)].map((match) => match[1]);
  const removed: string[] = [];
  const getElementById = (id: string) =>
    ids.includes(id) ? { remove: () => removed.push(id) } : null;
  Object.defineProperty(globalThis, 'document', { value: { getElementById }, configurable: true });
  return removed;
}

it('takes away the picture of the phone', () => {
  hideLaunchScreen();
  expect(SplashScreen.hideAsync).toHaveBeenCalledTimes(1);
});

it('takes away the picture of the page on the web, and nothing else', () => {
  jest.replaceProperty(Platform, 'OS', 'web');
  const removed = openPage();
  hideLaunchScreen();
  expect(removed).toEqual(['launch']);
  expect(SplashScreen.hideAsync).not.toHaveBeenCalled();
});

it('does not mind being asked twice', () => {
  jest.replaceProperty(Platform, 'OS', 'web');
  Object.defineProperty(globalThis, 'document', {
    value: { getElementById: () => null },
    configurable: true,
  });
  expect(hideLaunchScreen).not.toThrow();
});
