/**
 * Guard test — the shared components (@klasso/ui-mobile) take their colours from the tokens.
 * A colour code written in one of them does not follow the design system, nor the colour a school
 * chose; a name of V7 (`colors.ambre`) says a colour it no longer is.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { coloursOutsideTokens } from '@/lib/test-utils/colours-outside-tokens';

const COMPONENTS = join(
  __dirname,
  '..',
  '..',
  '..',
  '..',
  'packages',
  'ui-mobile',
  'src',
  'components',
);

/**
 * Not converted yet, each by the wave that redraws it. A file leaves this list with its last
 * colour code; nothing is added to it.
 */
const NOT_CONVERTED_YET = [
  // Wave 4 (pages/accueil-direction.md): a figure loses its six coloured variants.
  'KpiCard.tsx',
  // Wave 6 (pages/emploi-du-temps.md): eight shared tints of subjects, not defined yet.
  'ScheduleGrid.tsx',
];

const FILES = readdirSync(COMPONENTS).filter((file) => /\.tsx?$/.test(file));
const sourceOf = (file: string) => readFileSync(join(COMPONENTS, file), 'utf8');

describe('what the guard catches', () => {
  it.each([
    ["shadowColor: '#0f1419'", ['#0f1419']],
    ["color = '#FFF'", ['#FFF']],
    ["backgroundColor: '#0f141980'", ['#0f141980']],
    ['backgroundColor: colors.ambre[50]', ['colors.ambre']],
    ['color: colors.teal[500], borderColor: colors.gold[600]', ['colors.teal', 'colors.gold']],
    ['fill: colors.grape[50]; stroke: colors.navy[900]', ['colors.grape', 'colors.navy']],
  ])('%s', (source, found) => {
    expect(coloursOutsideTokens(source)).toEqual(found);
  });

  it.each([
    'backgroundColor: semantic.card',
    'color: statusColors.negative.fg',
    'backgroundColor: theme.primaryTint',
    '// See commit d6301a9b, and issue #228.',
    'const hues = colors.surface;',
  ])('leaves alone: %s', (source) => {
    expect(coloursOutsideTokens(source)).toEqual([]);
  });
});

describe('the shared components', () => {
  it('are all looked at', () => {
    expect(FILES.length).toBeGreaterThanOrEqual(20);
    expect(FILES).toEqual(expect.arrayContaining(['Button.tsx', 'StatusChip.tsx', 'Toast.tsx']));
  });

  it.each(FILES.filter((file) => !NOT_CONVERTED_YET.includes(file)))(
    '%s writes no colour of its own',
    (file) => {
      expect(coloursOutsideTokens(sourceOf(file))).toEqual([]);
    },
  );

  it.each(NOT_CONVERTED_YET)('%s is still to convert: take it off the list once it is', (file) => {
    expect(coloursOutsideTokens(sourceOf(file))).not.toEqual([]);
  });
});
