/**
 * Guard test — an icon comes from one table. The shared components (@klasso/ui-mobile) no longer
 * know the icon font, the screens that still do are counted and only fewer, nothing draws by hand
 * with react-native-svg, and Lucide enters by one file, a drawing at a time: taken whole, its
 * 1 700 icons would all be sent to every phone.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import type { LucideIcon } from 'lucide-react-native';

const APP = join(__dirname, '..', '..');
const SHARED = join(APP, '..', '..', 'packages', 'ui-mobile', 'src');
const APP_FOLDERS = ['app', 'components', 'lib'];

/** The table of the drawings, by its path among the shared components. */
const TABLE = 'components/icon-drawings.ts';

/** The screens of money that wait for their wave of the redesign. No name is ever added here. */
const STILL_ON_THE_FONT = [
  'components/billing/unpaid-row.tsx',
  'components/caisse/count-verdict.tsx',
  'components/caisse/session-summary.tsx',
];

/** Every way a file asks for a library or for a part of it, at its top or in its middle. */
const asksFor = (library: string) =>
  new RegExp(
    `(?:\\bfrom|\\bimport|\\b(?:require|import)\\s*\\()\\s*['"\`]${library}(?:/[^'"\`]*)?['"\`]`,
  );
const ICON_FONT = asksFor('@expo/vector-icons');
const DRAWN_BY_HAND = asksFor('react-native-svg');
/** Every way a file takes something from Lucide, with what it takes and from where. */
const FROM_LUCIDE =
  /(?:import|export)\s+(type\s+)?([^;'"]*?)\s*from\s+['"](lucide-react-native[^'"]*)['"]|(?:\b(?:require|import)\s*\(|\bimport)\s*['"`]lucide-react-native[^'"`]*['"`]/g;
const ONE_DRAWING = /^lucide-react-native\/icons\/[a-z0-9-]+$/;
const ONE_NAME = /^[A-Z]\w*$/;

const isSource = (file: string) =>
  /\.tsx?$/.test(file) && !/__tests__|test-utils|\.d\.ts$/.test(file);

/** The source files of a folder, by their path in it, written with `/`. */
function sourcesOf(folder: string): string[] {
  return readdirSync(folder, { recursive: true, encoding: 'utf8' })
    .map((file) => file.split('\\').join('/'))
    .filter(isSource);
}

/** What a source takes from Lucide in a way that brings more than one drawing, or hides which. */
function takenWholeFromLucide(source: string): string[] {
  return [...source.matchAll(FROM_LUCIDE)].flatMap(([whole, isType, names, from]) => {
    if (isType) return [];
    const isOneDrawing = ONE_DRAWING.test(from ?? '') && ONE_NAME.test(names ?? '');
    return isOneDrawing ? [] : [whole];
  });
}

const takesFromLucide = (source: string) => [...source.matchAll(FROM_LUCIDE)].length > 0;

const SHARED_FILES = sourcesOf(SHARED);
const APP_FILES = APP_FOLDERS.flatMap((folder) =>
  sourcesOf(join(APP, folder)).map((file) => `${folder}/${file}`),
);

describe('what the guard catches', () => {
  it.each([
    ["import { Check } from 'lucide-react-native';"],
    ["import * as Lucide from 'lucide-react-native';"],
    ["import { icons } from 'lucide-react-native/icons';"],
    ["import * as drawings from 'lucide-react-native/icons';"],
    ["export { Check } from 'lucide-react-native';"],
    ["const { Check } = require('lucide-react-native');"],
    ["const drawing = await import('lucide-react-native/icons/check');"],
    ["import {\n  Bell,\n  Check,\n} from 'lucide-react-native';"],
    ["import 'lucide-react-native';"],
    ['const drawings = await import(`lucide-react-native`);'],
  ])('%s', (source) => {
    expect(takenWholeFromLucide(source)).toHaveLength(1);
  });

  it.each([
    "import Check from 'lucide-react-native/icons/check';",
    "import Volume1 from 'lucide-react-native/icons/volume-1';",
    "import type { LucideIcon } from 'lucide-react-native';",
    "import { Icon } from '@klasso/ui-mobile';",
  ])('leaves alone: %s', (source) => {
    expect(takenWholeFromLucide(source)).toEqual([]);
  });

  it.each([
    "import { Ionicons } from '@expo/vector-icons';",
    "import Ionicons from '@expo/vector-icons/Ionicons';",
    "import type { Ionicons } from '@expo/vector-icons';",
    "export { Ionicons } from '@expo/vector-icons';",
    "import '@expo/vector-icons';",
    "const { Ionicons } = require('@expo/vector-icons');",
    'const Ionicons = require( "@expo/vector-icons/Ionicons" );',
    "const { Ionicons } = await import('@expo/vector-icons');",
    'const { Ionicons } = await import(`@expo/vector-icons`);',
  ])('the icon font: %s', (source) => {
    expect(ICON_FONT.test(source)).toBe(true);
  });

  it.each([
    "import Svg, { Path } from 'react-native-svg';",
    "import * as Svg from 'react-native-svg';",
    "import { SvgCss } from 'react-native-svg/css';",
    "const { Svg } = require('react-native-svg');",
    "const { Svg } = await import('react-native-svg');",
  ])('a drawing made by hand: %s', (source) => {
    expect(DRAWN_BY_HAND.test(source)).toBe(true);
  });

  it.each([
    "import { Icon } from '@klasso/ui-mobile';",
    "import { LineChart } from 'react-native-svg-charts';",
    "// The screens no longer know '@expo/vector-icons' nor 'react-native-svg'.",
  ])('neither of them: %s', (source) => {
    expect(ICON_FONT.test(source)).toBe(false);
    expect(DRAWN_BY_HAND.test(source)).toBe(false);
  });
});

describe('the icon font', () => {
  it('is looked for in every shared component and every screen', () => {
    expect(SHARED_FILES.length).toBeGreaterThanOrEqual(30);
    expect(SHARED_FILES).toEqual(expect.arrayContaining([TABLE, 'components/Icon.tsx']));
    expect(APP_FILES.length).toBeGreaterThanOrEqual(300);
  });

  it('is known to no shared component any more', () => {
    const onTheFont = SHARED_FILES.filter((file) =>
      ICON_FONT.test(readFileSync(join(SHARED, file), 'utf8')),
    );

    expect(onTheFont).toEqual([]);
  });

  it('is left to the screens that wait for their wave, and to no other', () => {
    const onTheFont = APP_FILES.filter((file) =>
      ICON_FONT.test(readFileSync(join(APP, file), 'utf8')),
    );

    expect(onTheFont.filter((file) => !STILL_ON_THE_FONT.includes(file))).toEqual([]);
  });
});

describe('a drawing made by hand', () => {
  it('is in no shared component and on no screen: `Icon` alone draws', () => {
    const isByHandIn = (folder: string) => (file: string) =>
      DRAWN_BY_HAND.test(readFileSync(join(folder, file), 'utf8'));

    expect(SHARED_FILES.filter(isByHandIn(SHARED))).toEqual([]);
    expect(APP_FILES.filter(isByHandIn(APP))).toEqual([]);
  });
});

describe('an icon filled with its colour', () => {
  it('is the sign laid on a film, and no other: the state of nothing is said by a filled icon', () => {
    const isFilledIn = (folder: string) => (file: string) =>
      /<Icon\b[^>]*\sfilled\b/.test(readFileSync(join(folder, file), 'utf8'));

    expect(SHARED_FILES.filter(isFilledIn(SHARED))).toEqual([]);
    expect(APP_FILES.filter(isFilledIn(APP))).toEqual(['components/ui/film.tsx']);
  });
});

describe('Lucide', () => {
  it('enters by the table of the drawings, and nowhere else', () => {
    const fromShared = SHARED_FILES.filter((file) =>
      takesFromLucide(readFileSync(join(SHARED, file), 'utf8')),
    );
    const fromTheApp = APP_FILES.filter((file) =>
      takesFromLucide(readFileSync(join(APP, file), 'utf8')),
    );

    expect(fromShared).toEqual([TABLE]);
    expect(fromTheApp).toEqual([]);
  });

  it('gives the table one drawing at a time, each by its name', () => {
    const table = readFileSync(join(SHARED, TABLE), 'utf8');

    expect(takenWholeFromLucide(table)).toEqual([]);
    expect([...table.matchAll(FROM_LUCIDE)].length).toBeGreaterThan(50);
  });

  it('is asked for the name each drawing has today: an old name goes with a major version', () => {
    const table = readFileSync(join(SHARED, TABLE), 'utf8');
    const asked = [...table.matchAll(FROM_LUCIDE)].filter(([, isType]) => !isType);
    const names = asked.map(([, , name]) => name);

    const today = asked.map(
      ([, , , from]) => jest.requireActual<{ default: LucideIcon }>(from).default.displayName,
    );

    expect(names.length).toBeGreaterThan(50);
    expect(names).toEqual(today);
  });
});
