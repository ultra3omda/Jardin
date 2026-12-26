/**
 * Guard test: what is converted speaks the design system V8 « Liaison » and nothing else
 * (design-system/klasso/MASTER.md § 12, ADR 0019).
 *
 * The names of before are gone from the whole site. The shared components, and what each wave of
 * the redesign listed in a file of `lib/ui/converted/`, are held to more: this test reads all
 * these files, so a new wave only adds its own.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const FOLDER = resolve(__dirname, '..');
const WEB = resolve(FOLDER, '../..');
/** One JSON file per wave: paths from `apps/web`, of files or of folders. */
const WAVES = join(WEB, 'lib/ui/converted');

/** What paints: `bg-`, `text-`, `hover:border-`… */
const PAINTS =
  '(?:bg|text|border|ring|ring-offset|outline|from|via|to|fill|stroke|divide|decoration|placeholder|caret|accent|shadow)';
/** The families of Tailwind: a shade chosen by hand, which no token follows. */
const TAILWIND_FAMILIES =
  'slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose';
/** The names of V7 « Médina » and of the public site before it. */
const V7_NAMES = 'navy|ambre|ink|paper|surface|terracotta|ochre|olive|rose-dust|teal-deep';

/** No page of the site may use these, listed by a wave or not: nothing paints them any more. */
const GONE: Array<[why: string, pattern: RegExp]> = [
  [
    'a colour family of Tailwind',
    new RegExp(`\\b${PAINTS}-(?:${TAILWIND_FAMILIES})-\\d{2,3}\\b`, 'g'),
  ],
  ['a name of V7', new RegExp(`\\b${PAINTS}-(?:${V7_NAMES})(?![\\w[(])(?:-[a-z0-9]+)?`, 'g')],
];

const REFUSED: typeof GONE = [
  ...GONE,
  ['white or black by hand', new RegExp(`\\b${PAINTS}-(?:white|black)\\b`, 'g')],
  ['a colour written in hexadecimal', /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b/gi],
  ['capitals', /\buppercase\b/g],
  ['an opacity to say « switched off »', /\b(?:disabled:opacity-\d+|opacity-50)\b/g],
  ['a dark theme that nothing turns on', /\bdark:/g],
  ['a shadow outside the three reliefs', /\bshadow-(?:sm|md|lg|xl|2xl|inner)\b/g],
];

/** The code of a file, without its comments: a comment may name what it replaced. */
function codeOf(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\/|\/\/ .*$/gm, '');
}

function refusedIn(source: string, refused = REFUSED): string[] {
  const code = codeOf(source);
  return refused.flatMap(([why, pattern]) =>
    Array.from(code.matchAll(pattern), ([found]) => `${found} (${why})`),
  );
}

const files = readdirSync(FOLDER, { withFileTypes: true })
  .filter((entry) => entry.isFile() && /\.tsx?$/.test(entry.name))
  .map((entry) => entry.name);

describe('The shared components use the names of V8 only', () => {
  it('reads every component of the folder', () => {
    expect(files.length).toBeGreaterThan(25);
    expect(files).toContain('button.tsx');
    expect(files).toContain('status-chip.tsx');
  });

  it.each(files)('%s', (file) => {
    expect(refusedIn(readFileSync(join(FOLDER, file), 'utf8'))).toEqual([]);
  });
});

/** A test may name an old colour to say that it is gone. */
const isSource = (file: string) =>
  /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file) && !file.split('/').includes('__tests__');

/** The source files under a listed path: the file itself, or all that its folder holds. */
function sourcesUnder(path: string): string[] {
  const place = join(WEB, path);
  if (!existsSync(place)) return [];
  if (!statSync(place).isDirectory()) return [path];
  return readdirSync(place, { recursive: true, encoding: 'utf8' })
    .map((file) => file.replace(/\\/g, '/'))
    .filter(isSource)
    .map((file) => `${path}/${file}`)
    .sort();
}

const waves = readdirSync(WAVES)
  .filter((name) => name.endsWith('.json'))
  .sort()
  .map((name) => {
    const listed = JSON.parse(readFileSync(join(WAVES, name), 'utf8')) as string[];
    return { name, listed, sources: listed.flatMap(sourcesUnder) };
  });

describe('The lists of what each wave converted', () => {
  it('are read, the one of wave 3 among them', () => {
    expect(waves.map(({ name }) => name)).toContain('wave-3.json');
  });

  it.each(waves)('$name names files and folders that exist, and that hold code', (wave) => {
    expect(wave.listed.length).toBeGreaterThan(0);
    expect(wave.listed.filter((path) => sourcesUnder(path).length === 0)).toEqual([]);
  });
});

describe('What a listed path covers', () => {
  it('is every source file of a folder, however deep, and none of its tests', () => {
    const shell = sourcesUnder('components/app-shell');
    expect(shell).toContain('components/app-shell/sidebar.tsx');
    expect(shell.filter((file) => /__tests__|\.test\./.test(file))).toEqual([]);
    expect(sourcesUnder('app/[locale]/(auth)')).toContain(
      'app/[locale]/(auth)/register/_components/register-form.tsx',
    );
  });

  it('is the file itself when a file is listed, and nothing when the path is gone', () => {
    expect(sourcesUnder('components/errors/error-screen.tsx')).toEqual([
      'components/errors/error-screen.tsx',
    ]);
    expect(sourcesUnder('components/gone')).toEqual([]);
  });
});

describe.each(waves)('What $name lists uses the names of V8 only', ({ sources }) => {
  it.each(sources)('%s', (file) => {
    expect(refusedIn(readFileSync(join(WEB, file), 'utf8'))).toEqual([]);
  });
});

describe('The whole site', () => {
  const everywhere = ['app', 'components', 'lib'].flatMap(sourcesUnder);

  it('paints with no name of before: neither a family of Tailwind nor a colour of V7', () => {
    expect(everywhere.length).toBeGreaterThan(500);
    const left = everywhere.flatMap((file) =>
      refusedIn(readFileSync(join(WEB, file), 'utf8'), GONE).map((found) => `${file}: ${found}`),
    );
    expect(left).toEqual([]);
  });
});

describe('The guard itself', () => {
  it.each([
    ['className="bg-slate-50"', 'bg-slate-50'],
    ['"border-green-500/40 text-sm"', 'border-green-500'],
    ['"hover:text-red-700"', 'text-red-700'],
    ['"text-neutral-500"', 'text-neutral-500'],
    ['"bg-white p-4"', 'bg-white'],
    ['"hover:bg-black/5"', 'bg-black'],
    ['"text-navy-900"', 'text-navy-900'],
    ['"bg-ambre-action"', 'bg-ambre-action'],
    ['"text-ink-500"', 'text-ink-500'],
    ['"bg-paper-100"', 'bg-paper-100'],
    ['"bg-surface"', 'bg-surface'],
    ['"bg-terracotta"', 'bg-terracotta'],
    ["color: '#0b7375'", '#0b7375'],
    ['"bg-[#fff]"', '#fff'],
    ['"text-xs uppercase tracking-wide"', 'uppercase'],
    ['"disabled:opacity-50"', 'disabled:opacity-50'],
    ['"peer-disabled:opacity-70"', 'disabled:opacity-70'],
    ['"opacity-50"', 'opacity-50'],
    ['"dark:border-destructive"', 'dark:'],
    ['"rounded-xl shadow-sm"', 'shadow-sm'],
  ])('refuses %s', (code, found) => {
    expect(refusedIn(code).join(' ')).toContain(found);
  });

  it.each([
    '"bg-page text-foreground border-hairline"',
    '"bg-sunken text-muted-foreground border-control"',
    '"bg-night text-on-night shadow-floating"',
    '"bg-positive-soft text-positive bg-caution-solid text-caution-on-solid"',
    '"text-neutral bg-neutral-soft bg-neutral-dot"',
    '"bg-[var(--surface-scrim)] text-[color:var(--text-disabled)]"',
    '"disabled:bg-sunken disabled:text-disabled opacity-0"',
    '"hover:shadow-raised shadow-modal rounded-2xl"',
    '// was text-navy-900 and #0f1419 before V8',
    'href={`#${id}`}',
  ])('accepts %s', (code) => {
    expect(refusedIn(code)).toEqual([]);
  });
});
