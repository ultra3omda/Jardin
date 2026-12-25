import { Text } from 'react-native';

import { ScreenBoundary } from '@/components/ui/screen-boundary';
import { setAccessToken } from '@/lib/api/client';
import { reportCrash } from '@/lib/crash-report';
import { empty, fakeAccessToken, installFakeApi, networkDown } from '@/lib/test-utils/fake-api';
import { render } from '@/lib/test-utils/render';

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('expo-constants', () => ({
  __esModule: true,
  default: { expoConfig: { version: '1.4.0' } },
}));

const ROUTE = 'POST /api/crash-reports';
const phone = globalThis as { __DEV__?: boolean };

let consoleError: jest.SpyInstance;

/** The reports the API received, once those on their way have arrived. */
async function received(api: ReturnType<typeof installFakeApi>) {
  await new Promise((resolve) => setTimeout(resolve, 0));
  return api.callsTo(ROUTE).map(({ body }) => body);
}

beforeEach(() => {
  phone.__DEV__ = false;
  consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  setAccessToken(fakeAccessToken('user-1', 'crash'));
});
afterEach(() => {
  phone.__DEV__ = true;
  setAccessToken(null);
  consoleError.mockRestore();
});

/** What whoever maintains Klasso learns when a page of the phone breaks. */
describe('a page that breaks', () => {
  it('says which one, and which part of the code', async () => {
    const api = installFakeApi({ [ROUTE]: () => empty(204) });
    function PupilCard(): never {
      throw new TypeError("Cannot read property 'firstName' of null");
    }

    const screen = await render(
      <ScreenBoundary screen="students/[id]">
        <PupilCard />
      </ScreenBoundary>,
    );

    expect(screen.shows("Cette page n'a pas pu s'afficher")).toBe(true);
    expect(await received(api)).toEqual([
      {
        screen: 'students/[id]',
        name: 'TypeError',
        message: "Cannot read property 'firstName' of null",
        trace: expect.stringContaining('PupilCard'),
        platform: 'ios',
        version: '1.4.0',
      },
    ]);
  });

  it('keeps for the phone what was written on it', async () => {
    const api = installFakeApi({ [ROUTE]: () => empty(204) });

    reportCrash(new Error('Unexpected text node: Amine Trabelsi. A text node cannot be here.'));

    expect(await received(api)).toMatchObject([
      { screen: 'app', message: 'Unexpected text node: …. A text node cannot be here.' },
    ]);
  });

  it('says it once, however often it is tried again', async () => {
    const api = installFakeApi({ [ROUTE]: () => empty(204) });

    for (const screen of ['meals', 'meals', 'news']) {
      reportCrash(new RangeError('Invalid time value'), screen);
    }

    expect(await received(api)).toMatchObject([{ screen: 'meals' }, { screen: 'news' }]);
  });

  it.each([
    ['nobody has signed in', () => setAccessToken(null)],
    ['somebody is writing the application', () => void (phone.__DEV__ = true)],
  ])('says nothing while %s', async (_when, set) => {
    const api = installFakeApi({ [ROUTE]: () => empty(204) });
    set();

    reportCrash(new Error('said to nobody'));

    expect(await received(api)).toEqual([]);
  });

  it('is no more broken when the report does not leave', async () => {
    const api = installFakeApi({ [ROUTE]: networkDown });

    reportCrash(new Error('without a network'));

    expect(await received(api)).toHaveLength(1);
    expect(consoleError).toHaveBeenLastCalledWith(expect.stringContaining('crash report'));
  });

  it('leaves the others alone', async () => {
    const api = installFakeApi({});
    const screen = await render(
      <ScreenBoundary screen="news">
        <Text>Rien à signaler</Text>
      </ScreenBoundary>,
    );

    expect(screen.shows('Rien à signaler')).toBe(true);
    expect(api.calls).toEqual([]);
  });
});
