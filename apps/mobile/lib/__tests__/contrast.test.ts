/** What is written in the app can be read, whatever colour a school picks. */
import { DEFAULT_THEME, buildTheme } from '@klasso/ui-mobile/src/theme';
import { semantic, statusColors } from '@klasso/ui-mobile/src/tokens/colors';
import { contrastRatio, readable } from '@klasso/ui-mobile/src/tokens/contrast';

const TEXT = 4.5;
const CONTROL = 3;

const SURFACES = [semantic.card, semantic.page, semantic.sunken];
/** 5832 colours, from black to white through every hue. */
const LEVELS = Array.from({ length: 18 }, (_, i) => (i * 15).toString(16).padStart(2, '0'));
const ANY_COLOUR = LEVELS.flatMap((r) => LEVELS.flatMap((g) => LEVELS.map((b) => `#${r}${g}${b}`)));

/** The lowest contrast of a colour with the surfaces it may be drawn on. */
const lowest = (color: string, surfaces: readonly string[]) =>
  Math.min(...surfaces.map((surface) => contrastRatio(color, surface)));

describe('contrastRatio', () => {
  it('goes from 1 for the same colour to 21 for black on white', () => {
    expect(contrastRatio('#94a3b8', '#94a3b8')).toBe(1);
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21);
    expect(contrastRatio('#94a3b8', '#ffffff')).toBeCloseTo(2.56, 2);
  });
});

describe('the colours to write with', () => {
  const READ: [name: string, color: string][] = [
    ['the text', semantic.text],
    ['the muted text', semantic.textMuted],
    ['the action', semantic.action],
    ...Object.entries(statusColors).map(
      ([role, { fg }]) => [`the text « ${role} »`, fg] as [string, string],
    ),
  ];
  it.each(READ)('%s can be read on a card and on the page', (_name, color) => {
    expect(lowest(color, SURFACES)).toBeGreaterThanOrEqual(TEXT);
  });

  it.each(Object.entries(statusColors))('a chip « %s » can be read', (_role, look) => {
    expect(contrastRatio(look.fg, look.bg)).toBeGreaterThanOrEqual(TEXT);
    expect(contrastRatio(look.onSolid, look.solid)).toBeGreaterThanOrEqual(TEXT);
  });

  it('shows where a field is', () => {
    expect(lowest(semantic.control, SURFACES)).toBeGreaterThanOrEqual(CONTROL);
  });
});

describe('readable', () => {
  it('leaves alone a colour that can be read already', () => {
    expect(readable('#1d4ed8')).toBe('#1d4ed8');
  });

  it('darkens any other just enough, also for a badge tinted with the colour itself', () => {
    const tinted = (color: string) =>
      `#${(color.slice(1).match(/../g) ?? [])
        .map((hex) => Math.round(parseInt(hex, 16) * 0.14 + 255 * 0.86))
        .map((value) => value.toString(16).padStart(2, '0'))
        .join('')}`;

    const unreadable = ANY_COLOUR.filter(
      (color) => lowest(readable(color), [...SURFACES, tinted(color)]) < TEXT,
    );
    expect(unreadable).toEqual([]);
  });
});

describe('the theme of a school', () => {
  const themeProblems = (theme: ReturnType<typeof buildTheme>) => [
    ...(contrastRatio(theme.onPrimary, theme.primary) < TEXT ? ['text of a button'] : []),
    ...(lowest(theme.primaryText, [...SURFACES, theme.primaryTint]) < TEXT ? ['link'] : []),
    ...(contrastRatio(semantic.card, theme.primaryDark) < TEXT ? ['title of the login'] : []),
    ...(contrastRatio(statusColors.caution.bg, theme.primaryDark) < TEXT ? ['line under it'] : []),
  ];

  it('can be read in the colours of Klasso', () => {
    expect(themeProblems(DEFAULT_THEME)).toEqual([]);
  });

  it('can be read whatever colour the school picks', () => {
    const problems = ANY_COLOUR.map((color) => [color, themeProblems(buildTheme(color))] as const);
    expect(problems.filter(([, found]) => found.length > 0)).toEqual([]);
  });

  it('keeps the exact colour of the school on its buttons', () => {
    expect(buildTheme('#0f766e')).toMatchObject({ primary: '#0f766e', onPrimary: '#ffffff' });
    expect(buildTheme('#facc15')).toMatchObject({ primary: '#facc15', onPrimary: '#000000' });
  });
});
