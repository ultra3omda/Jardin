/**
 * Guard test — what a wave of the redesign converted stays converted. Each wave lists its files and
 * folders in `lib/test-utils/converted/<wave>.json`, by their path in `apps/mobile` or in
 * `packages/ui-mobile`; a later wave adds its own list, and none is taken out of one.
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

import { outsideTheDesignSystem } from '@/lib/test-utils/outside-the-design-system';

const APP = join(__dirname, '..', '..');
const SHARED_COMPONENTS = join(APP, '..', '..', 'packages', 'ui-mobile');
const LISTS = join(APP, 'lib', 'test-utils', 'converted');

const WAVES = readdirSync(LISTS).filter((file) => file.endsWith('.json'));

const listOf = (wave: string): unknown => JSON.parse(readFileSync(join(LISTS, wave), 'utf8'));

/** Where a listed path is: in the app first, then among the shared components. */
function placeOf(path: string): string | null {
  return [APP, SHARED_COMPONENTS].map((root) => join(root, path)).find(existsSync) ?? null;
}

const isSource = (file: string) => /\.tsx?$/.test(file) && !/__tests__|\.d\.ts$/.test(file);

/** The source files a listed path stands for: itself, or every one of its folder. */
function filesOf(path: string): string[] {
  const place = placeOf(path);
  if (!place) return [];
  if (!statSync(place).isDirectory()) return [path];
  return readdirSync(place, { recursive: true, encoding: 'utf8' })
    .map((file) => `${path}/${file.split('\\').join('/')}`)
    .filter(isSource);
}

const LISTED = WAVES.flatMap((wave) => (listOf(wave) as string[]).map((path) => ({ wave, path })));
const FILES = LISTED.flatMap(({ path }) => filesOf(path));

describe('what the guard catches', () => {
  it.each([
    ["borderTopColor: '#e5e0d5'", ['#e5e0d5']],
    ['color: colors.red[600], backgroundColor: colors.ambre[50]', ['colors.ambre', 'colors.red']],
    ["import { Ionicons } from '@expo/vector-icons';", ['Ionicons']],
    ["import { Text, View } from 'react-native';", ["Text from 'react-native'"]],
    ["import {\n  Text as Plain,\n  type ViewStyle,\n} from 'react-native';", ["Text from 'react-native'"]],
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

describe('the lists of what is converted', () => {
  it('are read, one per wave', () => {
    expect(WAVES).toEqual(expect.arrayContaining(['wave-3.json']));
  });

  it.each(WAVES)('%s is a list of paths', (wave) => {
    const list = listOf(wave);

    expect(Array.isArray(list)).toBe(true);
    expect((list as unknown[]).filter((path) => typeof path !== 'string')).toEqual([]);
  });

  it('name files and folders that exist', () => {
    expect(LISTED.filter(({ path }) => !placeOf(path))).toEqual([]);
  });

  it('name each file once', () => {
    expect(FILES.filter((file, index) => FILES.indexOf(file) !== index)).toEqual([]);
  });
});

describe('what is converted', () => {
  it('is looked at', () => {
    expect(FILES.length).toBeGreaterThanOrEqual(LISTED.length);
  });

  it.each(FILES)('%s follows the design system', (file) => {
    const place = placeOf(file);

    expect(place).not.toBeNull();
    expect(outsideTheDesignSystem(readFileSync(place ?? '', 'utf8'))).toEqual([]);
  });
});
