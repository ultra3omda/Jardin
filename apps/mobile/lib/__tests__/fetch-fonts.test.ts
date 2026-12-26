/**
 * When a font can be written with. On a phone, as soon as expo-font has loaded it. In a browser,
 * expo-font answers before the file is there (at once in Safari and Firefox, after six seconds at
 * most elsewhere), and a text that asks for a family on its way is not drawn at all meanwhile: the
 * page loads each face itself, with what every browser has for it (`FontFace`, `document.fonts`).
 */
import { loadAsync, type FontSource } from 'expo-font';

import { fetchFonts as fetchOnAPhone } from '../fetch-fonts';

jest.mock('expo-font', () => ({ loadAsync: jest.fn() }));

const askExpoFont = jest.mocked(loadAsync);

type Fetch = (files: Record<string, FontSource>) => Promise<void>;

/** The module as a page that has just been opened has it: it remembers nothing. */
function inANewPage(): Fetch {
  let fetchFonts: Fetch | undefined;
  jest.isolateModules(() => {
    ({ fetchFonts } = jest.requireActual<{ fetchFonts: Fetch }>('../fetch-fonts.web'));
  });
  return fetchFonts!;
}

/** As a web build gives a font file: its address (@expo/metro-config, asset-transformer). */
const FILES = {
  'MarkaziText-SemiBold': '/assets/markazi/MarkaziText_600SemiBold.d7284.ttf',
  'IBMPlexSansArabic-Regular': '/assets/@expo-google-fonts+plex@0.4.2/Regular.ba73b.ttf',
  'IBMPlexSansArabic-Medium': '/assets/plex/Medium.daa38.ttf',
  'IBMPlexSansArabic-SemiBold': '/assets/plex/SemiBold.719a0.ttf',
};
const FAMILIES = Object.keys(FILES);

/** A face as a browser makes one: nothing is fetched before `load`, which the test answers. */
class Face {
  status = 'unloaded';
  arrive: () => void = () => undefined;
  fail: (error: Error) => void = () => undefined;

  constructor(
    readonly family: string,
    readonly source: string,
  ) {
    made.push(this);
  }

  load(): Promise<Face> {
    this.status = 'loading';
    return new Promise((resolve, reject) => {
      this.arrive = () => {
        this.status = 'loaded';
        resolve(this);
      };
      this.fail = reject;
    });
  }
}

let made: Face[] = [];
let inThePage: Face[] = [];

const faceOf = (family: string) => made.filter((face) => face.family === family).at(-1)!;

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

function aBrowser({ withFontFace = true } = {}) {
  made = [];
  inThePage = [];
  const fonts = { add: (face: Face) => inThePage.push(face) };
  Object.defineProperty(globalThis, 'document', { value: { fonts }, configurable: true });
  Object.defineProperty(globalThis, 'FontFace', {
    value: withFontFace ? Face : undefined,
    configurable: true,
  });
}

beforeEach(() => {
  askExpoFont.mockReset();
  askExpoFont.mockResolvedValue(undefined);
  aBrowser();
});

afterEach(() => {
  Reflect.deleteProperty(globalThis, 'document');
  Reflect.deleteProperty(globalThis, 'FontFace');
});

describe('on a phone', () => {
  it('has the fonts as soon as expo-font has loaded them', async () => {
    await fetchOnAPhone(FILES);

    expect(askExpoFont).toHaveBeenCalledWith(FILES);
    expect(made).toEqual([]);
  });

  it('says so when a file cannot be loaded', async () => {
    askExpoFont.mockRejectedValue(new Error('no such asset'));

    await expect(fetchOnAPhone(FILES)).rejects.toThrow('no such asset');
  });
});

describe('in a browser', () => {
  it('makes one face per family, under the name the texts ask for, from the address of its file', async () => {
    void inANewPage()(FILES);
    await new Promise((resolve) => setImmediate(resolve));

    expect(made.map(({ family, source }) => [family, source])).toEqual(
      Object.entries(FILES).map(([family, address]) => [family, `url("${address}")`]),
    );
  });

  it('does not go through expo-font, whose answer says nothing of the files', async () => {
    void inANewPage()(FILES);
    await new Promise((resolve) => setImmediate(resolve));

    expect(askExpoFont).not.toHaveBeenCalled();
  });

  it('takes the address where a build gives it in an object', async () => {
    void inANewPage()({ 'MarkaziText-SemiBold': { uri: '/assets/markazi.ttf' } });
    await new Promise((resolve) => setImmediate(resolve));

    expect(made.map(({ source }) => source)).toEqual(['url("/assets/markazi.ttf")']);
  });

  it('does not have them while a file is on its way, and puts no face in the page before it is there', async () => {
    const fetching = inANewPage()(FILES);
    await stateOf(fetching);
    FAMILIES.slice(0, 3).forEach((family) => faceOf(family).arrive());

    expect(await stateOf(fetching)).toBe('pending');
    expect(inThePage.map(({ family }) => family)).toEqual(FAMILIES.slice(0, 3));
    expect(inThePage.every(({ status }) => status === 'loaded')).toBe(true);
  });

  it('has them once the four files have arrived, each in the page once', async () => {
    const fetching = inANewPage()(FILES);
    await stateOf(fetching);
    FAMILIES.forEach((family) => faceOf(family).arrive());

    expect(await stateOf(fetching)).toBe('done');
    expect(inThePage.map(({ family }) => family).sort()).toEqual([...FAMILIES].sort());
  });

  it('says so when one file does not come, and keeps the others', async () => {
    const fetching = inANewPage()(FILES);
    await stateOf(fetching);
    FAMILIES.slice(0, 3).forEach((family) => faceOf(family).arrive());
    faceOf(FAMILIES[3]).fail(new Error('network'));

    expect(await stateOf(fetching)).toEqual(new Error('network'));
    expect(inThePage).toHaveLength(3);
  });

  it('says so, without breaking, in a browser too old to load a font by itself', async () => {
    aBrowser({ withFontFace: false });
    let fetching: Promise<void> | undefined;

    expect(() => (fetching = inANewPage()(FILES))).not.toThrow();
    await expect(fetching).rejects.toThrow('cannot load a font');
    expect(inThePage).toEqual([]);
  });

  it('says so when a file has no address', async () => {
    await expect(inANewPage()({ 'MarkaziText-SemiBold': 12 })).rejects.toThrow(
      'MarkaziText-SemiBold',
    );
  });

  it('makes nothing twice when asked again once they are there (Arabic, French, Arabic again)', async () => {
    const fetchFonts = inANewPage();
    const first = fetchFonts(FILES);
    await stateOf(first);
    FAMILIES.forEach((family) => faceOf(family).arrive());
    await first;

    await fetchFonts(FILES);

    expect(made).toHaveLength(4);
    expect(inThePage).toHaveLength(4);
  });

  it('makes nothing twice when asked again while they are on their way', async () => {
    const fetchFonts = inANewPage();
    const first = fetchFonts(FILES);
    const second = fetchFonts(FILES);
    await stateOf(first);
    FAMILIES.forEach((family) => faceOf(family).arrive());

    expect(await stateOf(first)).toBe('done');
    expect(await stateOf(second)).toBe('done');
    expect(made).toHaveLength(4);
    expect(inThePage).toHaveLength(4);
  });

  it('only fetches again the file that did not come, when asked once more', async () => {
    const fetchFonts = inANewPage();
    const first = fetchFonts(FILES);
    await stateOf(first);
    FAMILIES.slice(0, 3).forEach((family) => faceOf(family).arrive());
    faceOf(FAMILIES[3]).fail(new Error('network'));
    await stateOf(first);

    const second = fetchFonts(FILES);
    await stateOf(second);

    expect(made.map(({ family }) => family)).toEqual([...FAMILIES, FAMILIES[3]]);

    faceOf(FAMILIES[3]).arrive();

    expect(await stateOf(second)).toBe('done');
    expect(inThePage).toHaveLength(4);
  });
});
