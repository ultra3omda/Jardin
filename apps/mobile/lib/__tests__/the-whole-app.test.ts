/**
 * Guard test — every screen of the app and every shared component follows the design system. It
 * read, wave after wave, the list of what was converted; nothing waits for its wave any more.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import { outsideTheDesignSystem } from '@/lib/test-utils/outside-the-design-system';

const REPO = join(__dirname, '..', '..', '..', '..');
const FOLDERS = [
  'apps/mobile/app',
  'apps/mobile/components',
  'apps/mobile/lib',
  'packages/ui-mobile/src/components',
  'packages/ui-mobile/src/lib',
];

/** What leaves it on purpose, with the reason. */
const ON_PURPOSE: Record<string, string> = {
  'packages/ui-mobile/src/components/Text.tsx': 'the one text every other is made of',
  'apps/mobile/lib/tenant/school-colours.ts': 'the colours a school chooses its own from',
};

const isSource = (file: string) =>
  /\.tsx?$/.test(file) && !/__tests__|test-utils|\.d\.ts$/.test(file);

const FILES = FOLDERS.flatMap((folder) =>
  readdirSync(join(REPO, folder), { recursive: true, encoding: 'utf8' })
    .map((file) => `${folder}/${file.split('\\').join('/')}`)
    .filter(isSource),
);

const strayIn = (file: string) => outsideTheDesignSystem(readFileSync(join(REPO, file), 'utf8'));

describe('what the guard catches', () => {
  it.each([
    ["borderTopColor: '#e5e0d5'", ['#e5e0d5']],
    ['color: colors.red[600], backgroundColor: colors.ambre[50]', ['colors.red', 'colors.ambre']],
    ["import { Ionicons } from '@expo/vector-icons';", ['Ionicons']],
    ["import { Text, View } from 'react-native';", ["Text from 'react-native'"]],
    [
      "import {\n  Text as Plain,\n  type ViewStyle,\n} from 'react-native';",
      ["Text from 'react-native'"],
    ],
    ['style={{ opacity: disabled ? 0.5 : 1 }}', ['opacity: disabled ? 0.5']],
    ['<ZelligePattern opacity={0.12} />', ['opacity={0.12']],
    ["textTransform: 'uppercase'", ["textTransform: 'uppercase'"]],
  ])('%s', (source, found) => {
    expect(outsideTheDesignSystem(source)).toEqual(found);
  });

  it.each([
    "import { Text, semantic } from '@klasso/ui-mobile';",
    "import { TextInput, View, type TextStyle } from 'react-native';",
    'style={{ opacity: presence }}',
    'style={{ opacity: isShown ? 1 : 0 }}',
    'shadowOpacity: 0.18',
    'backgroundColor: statusColors.negative.bg, color: theme.primaryText',
    "textTransform: 'none'",
  ])('leaves alone: %s', (source) => {
    expect(outsideTheDesignSystem(source)).toEqual([]);
  });
});

describe('the app', () => {
  it('is looked at whole', () => {
    expect(FILES.length).toBeGreaterThan(300);
    expect(FILES).toEqual(expect.arrayContaining(Object.keys(ON_PURPOSE)));
  });

  it('writes nothing outside the design system', () => {
    const stray = FILES.filter((file) => !(file in ON_PURPOSE))
      .map((file) => ({ file, found: strayIn(file) }))
      .filter(({ found }) => found.length > 0);
    expect(stray).toEqual([]);
  });

  it('keeps no exception that is no longer one', () => {
    expect(Object.keys(ON_PURPOSE).filter((file) => strayIn(file).length === 0)).toEqual([]);
  });
});
