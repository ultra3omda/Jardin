/**
 * When a font can be written with. On a phone, as soon as expo-font has loaded it. In a browser,
 * expo-font answers before the file is there (at once in Safari and Firefox, after six seconds at
 * most elsewhere), and a text that asks for a family on its way is not drawn at all meanwhile.
 */
import { loadAsync } from 'expo-font';

import { fetchFonts as fetchOnAPhone } from '../fetch-fonts';

jest.mock('expo-font', () => ({ loadAsync: jest.fn() }));

const writeRules = jest.mocked(loadAsync);
const { fetchFonts: fetchInABrowser } =
  jest.requireActual<typeof import('../fetch-fonts')>('../fetch-fonts.web');

const FILES = { 'IBMPlexSansArabic-Regular': 1, 'MarkaziText-SemiBold': 2 };
const A_FACE = {} as FontFace;

/** What the browser answers for each family, when the test says so. */
let fileOf: Record<string, { arrive: () => void; fail: (error: Error) => void }>;
const askedOfTheBrowser = jest.fn();

type State = 'pending' | 'done' | Error;
const states = new WeakMap<Promise<void>, { now: State }>();

/** Says whether a promise has settled, after everything already due has run. */
async function stateOf(promise: Promise<void>): Promise<State> {
  if (!states.has(promise)) {
    const state: { now: State } = { now: 'pending' };
    states.set(promise, state);
    promise.then(
      () => (state.now = 'done'),
      (error: Error) => (state.now = error),
    );
  }
  await new Promise((resolve) => setImmediate(resolve));
  return states.get(promise)!.now;
}

beforeEach(() => {
  writeRules.mockReset();
  writeRules.mockResolvedValue(undefined);
  askedOfTheBrowser.mockReset();
  fileOf = {};
  const fonts = {
    load: (font: string) => {
      askedOfTheBrowser(font);
      const family = /"(.+)"/.exec(font)?.[1] ?? '';
      return new Promise<FontFace[]>((resolve, reject) => {
        fileOf[family] = { arrive: () => resolve([A_FACE]), fail: reject };
      });
    },
  };
  Object.defineProperty(globalThis, 'document', { value: { fonts }, configurable: true });
});

afterEach(() => {
  Reflect.deleteProperty(globalThis, 'document');
});

describe('on a phone', () => {
  it('has the fonts as soon as expo-font has loaded them', async () => {
    await fetchOnAPhone(FILES);

    expect(writeRules).toHaveBeenCalledWith(FILES);
    expect(askedOfTheBrowser).not.toHaveBeenCalled();
  });

  it('says so when a file cannot be loaded', async () => {
    writeRules.mockRejectedValue(new Error('no such asset'));

    await expect(fetchOnAPhone(FILES)).rejects.toThrow('no such asset');
  });
});

describe('in a browser', () => {
  it('lets expo-font write the rules, then asks the browser for each family', async () => {
    const fetching = fetchInABrowser(FILES);
    await stateOf(fetching);

    expect(writeRules).toHaveBeenCalledWith(FILES);
    expect(askedOfTheBrowser.mock.calls.map(([font]) => font)).toEqual([
      '1em "IBMPlexSansArabic-Regular"',
      '1em "MarkaziText-SemiBold"',
    ]);
  });

  it('does not have them while a file is on its way, whatever expo-font said', async () => {
    const fetching = fetchInABrowser(FILES);
    await stateOf(fetching);
    fileOf['IBMPlexSansArabic-Regular'].arrive();

    expect(await stateOf(fetching)).toBe('pending');
  });

  it('has them once the browser has every file', async () => {
    const fetching = fetchInABrowser(FILES);
    await stateOf(fetching);
    fileOf['IBMPlexSansArabic-Regular'].arrive();
    fileOf['MarkaziText-SemiBold'].arrive();

    expect(await stateOf(fetching)).toBe('done');
  });

  it('goes on waiting when expo-font gave up after its six seconds: a slow network needs more', async () => {
    writeRules.mockRejectedValue(new Error('6000ms timeout exceeded'));
    const fetching = fetchInABrowser(FILES);

    expect(await stateOf(fetching)).toBe('pending');

    fileOf['IBMPlexSansArabic-Regular'].arrive();
    fileOf['MarkaziText-SemiBold'].arrive();

    expect(await stateOf(fetching)).toBe('done');
  });

  it('says so when a file does not come', async () => {
    const fetching = fetchInABrowser(FILES);
    await stateOf(fetching);
    fileOf['IBMPlexSansArabic-Regular'].arrive();
    fileOf['MarkaziText-SemiBold'].fail(new Error('network'));

    expect(await stateOf(fetching)).toEqual(new Error('network'));
  });

  it('says why when the rules could not be written: the browser then knows no such family', async () => {
    writeRules.mockRejectedValue(new Error('the page takes no font'));
    Object.defineProperty(globalThis, 'document', {
      value: { fonts: { load: () => Promise.resolve([]) } },
      configurable: true,
    });

    await expect(fetchInABrowser(FILES)).rejects.toThrow('the page takes no font');
  });

  it('never says a family is there when the browser found no file for it', async () => {
    Object.defineProperty(globalThis, 'document', {
      value: { fonts: { load: () => Promise.resolve([]) } },
      configurable: true,
    });

    await expect(fetchInABrowser(FILES)).rejects.toThrow('IBMPlexSansArabic-Regular');
  });
});
