/**
 * Guard test: what the colour classes of the web app really paint.
 *
 * It reads the values of `app/globals.css` through `tailwind.config.ts`, so a change in either
 * file is measured. Each line shows the ratio before the accessibility pass of December 2026
 * and the one computed now. WCAG 2.1 AA asks for 4.5 for text and 3 for the shape of a control.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import postcss from 'postcss';
import tailwindcss, { type Config } from 'tailwindcss';
import resolveConfig from 'tailwindcss/resolveConfig';
import { describe, expect, it } from 'vitest';

import tailwindConfig from '../../../tailwind.config';

import { contrastRatio, hslTripletToHex, paintOver } from './css-colours';

const WEB = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const CSS = readFileSync(join(WEB, 'app/globals.css'), 'utf8');

const TEXT = 4.5;
const CONTROL = 3;

type Tokens = Record<string, string>;

/** Custom properties declared in the first block of `selector`. */
function tokensOf(selector: string): Tokens {
  const start = CSS.indexOf(`${selector} {`);
  if (start === -1) return {};
  const block = CSS.slice(start, CSS.indexOf('}', start));
  return Object.fromEntries(
    Array.from(block.matchAll(/--([\w-]+):\s*([^;]+);/g), ([, name, value]) => [
      name,
      value.trim(),
    ]),
  );
}

const THEME_KEY = {
  bg: 'backgroundColor',
  text: 'textColor',
  border: 'borderColor',
  ring: 'ringColor',
} as const;

const theme = resolveConfig(tailwindConfig).theme as unknown as Record<string, unknown>;

/** `bg-destructive/10` → the value Tailwind writes for it, and its opacity. */
function lookUp(className: string): { value: string; opacity: number } {
  const [name, opacity = '100'] = className.split('/');
  const [property, ...path] = name.split('-');
  let found: unknown = theme[THEME_KEY[property as keyof typeof THEME_KEY]];
  let key = '';
  for (const part of path) {
    key = key ? `${key}-${part}` : part;
    const next: unknown = (found as Record<string, unknown>)[key];
    if (next === undefined) continue;
    found = next;
    key = '';
  }
  if (typeof found === 'object' && found) found = (found as Record<string, unknown>).DEFAULT;
  if (typeof found === 'function') found = found({});
  if (key || typeof found !== 'string') throw new Error(`${className} is not in the theme`);
  return { value: found, opacity: Number(opacity) / 100 };
}

function toHex(value: string, tokens: Tokens): string {
  const resolved = value.replace(/var\(--([\w-]+)\)/g, (_, name: string) => tokens[name]);
  if (resolved.includes('var(')) return toHex(resolved, tokens);
  const triplet = resolved.replace(/^\w+\(|\s*(\/.*)?\)$/g, '');
  if (resolved.startsWith('hsl(')) return hslTripletToHex(triplet);
  return resolved.length === 4 ? resolved.replace(/\w/g, '$&$&') : resolved.toLowerCase();
}

/** Ratio of `foreground` on `background`, both painted on `surface` when they are translucent. */
function measure(foreground: string, background: string, surface = 'bg-white'): number {
  const tokens = { ...tokensOf(':root'), ...tokensOf(`.${background}`) };
  const paint = (className: string, under: string) => {
    const { value, opacity } = lookUp(className);
    return paintOver(toHex(value, tokens), opacity, under);
  };
  const under = paint(background, paint(surface, '#ffffff'));
  return contrastRatio(paint(foreground, under), under);
}

type Pair = [use: string, before: string, foreground: string, background: string, surface?: string];

const TEXT_PAIRS: Pair[] = [
  ['orange button', '3.08', 'text-white', 'bg-ambre-500'],
  ['orange button, hover', '3.97', 'text-white', 'bg-ambre-600'],
  ['orange link on a card', '3.97', 'text-ambre-600', 'bg-white'],
  ['orange link on the page', '3.60', 'text-ambre-600', 'bg-paper-50'],
  ['orange link on its tint', '3.65', 'text-ambre-600', 'bg-ambre-50'],
  ['orange badge', '4.90', 'text-ambre-700', 'bg-ambre-100'],
  ['teal button', '4.68', 'text-primary-foreground', 'bg-primary'],
  ['teal button, hover', '3.98', 'text-primary-foreground', 'bg-primary/90'],
  ['teal link on a card', '4.68', 'text-primary', 'bg-white'],
  ['teal link on the page', '4.25', 'text-primary', 'bg-paper-50'],
  ['teal chip', '4.10', 'text-primary', 'bg-primary/10'],
  ['error message on a card', '3.76', 'text-destructive', 'bg-white'],
  ['error message on its tint', '3.29', 'text-destructive', 'bg-destructive/10'],
  ['same, on the page', '3.00', 'text-destructive', 'bg-destructive/10', 'bg-paper-50'],
  ['delete button', '3.60', 'text-destructive-foreground', 'bg-destructive'],
  ['delete button, hover', '3.22', 'text-destructive-foreground', 'bg-destructive/90'],
  ['secondary text on a card', '4.76', 'text-muted-foreground', 'bg-white'],
  ['secondary text on the page', '4.31', 'text-muted-foreground', 'bg-paper-50'],
  ['secondary text on grey', '4.34', 'text-muted-foreground', 'bg-muted'],
  ['date or hint on a card', '2.56', 'text-ink-300', 'bg-white'],
  ['date or hint on the page', '2.32', 'text-ink-300', 'bg-paper-50'],
  ['date or hint on a pale row', '2.47', 'text-ink-300', 'bg-paper-100'],
  ['detail line on a card', 'no colour', 'text-ink-400', 'bg-white'],
  ['side menu label', '7.22', 'text-navy-500', 'bg-navy-900'],
  ['close button on a dark title', 'no colour', 'text-navy-400', 'bg-navy-900'],
  // The public site, in the names of the application since wave 9 (pages/site-public.md).
  ['landing: small print', '3.98', 'text-muted-foreground', 'bg-page'],
  ['landing: small print, alternate section', '3.65', 'text-muted-foreground', 'bg-sunken'],
  ['landing: badge of the plan most chosen', '3.17', 'text-on-night', 'bg-night'],
  ['landing: icon of a module or of a guarantee', '3.62', 'text-foreground', 'bg-sunken', 'bg-page'],
  ['landing: teal link', '3.48', 'text-primary', 'bg-page'],
  ['landing: teal link, alternate section', '3.19', 'text-primary', 'bg-sunken'],
  ['landing: text of a reason, dark band', '4.97', 'text-on-night-muted', 'bg-night-active', 'bg-night'],
  ['landing: teal button', '3.48', 'text-primary-foreground', 'bg-primary'],
  ['landing: outlined button of the dark band, hover', '4.72', 'text-on-night', 'bg-night-active'],
  ['landing: sentence under the title, dark band', 'new', 'text-on-night-muted', 'bg-night'],
  // Design system V8 (ADR 0020): the named colours of a converted screen.
  ['V8: text on the page', 'new', 'text-foreground', 'bg-page'],
  ['V8: hint on the page', 'new', 'text-muted-foreground', 'bg-page'],
  ['V8: hint on a table header', 'new', 'text-muted-foreground', 'bg-sunken'],
  ['V8: link on a table header', 'new', 'text-primary', 'bg-sunken'],
  ['V8: link on the hovered row', 'new', 'text-primary', 'bg-accent'],
  ['V8: quiet button', 'new', 'text-secondary-foreground', 'bg-secondary'],
  ['V8: side menu', 'new', 'text-on-night', 'bg-night'],
  ['V8: the main button of the public site, its words', 'new', 'text-primary', 'bg-card'],
  ['V8: the same, under the pointer', 'new', 'text-primary', 'bg-page'],
  ['V8: side menu, section', 'new', 'text-on-night-muted', 'bg-night'],
  ['V8: side menu, chosen entry', 'new', 'text-on-night', 'bg-night-active'],
  ['V8: side menu, entry under the pointer', 'new', 'text-on-night', 'bg-night-active/50', 'bg-night'],
  ['V8: link on the page', 'new', 'text-primary', 'bg-page'],
  ['V8: initials in the top bar', 'new', 'text-primary', 'bg-primary/10', 'bg-page'],
  ['V8: counter of what is not read', 'new', 'text-primary-foreground', 'bg-primary'],
  ['V8: page that was not read again', 'new', 'text-foreground', 'bg-caution-soft'],
  ['V8: mark of a step that went well', 'new', 'text-positive', 'bg-page'],
  ['V8: status done', 'new', 'text-positive', 'bg-positive-soft'],
  ['V8: status to watch', 'new', 'text-caution', 'bg-caution-soft'],
  ['V8: status needs an action', 'new', 'text-negative', 'bg-negative-soft'],
  ['V8: status planned', 'new', 'text-info', 'bg-info-soft'],
  ['V8: status rest', 'new', 'text-rest', 'bg-rest-soft'],
  ['V8: status without follow-up', 'new', 'text-neutral', 'bg-neutral-soft'],
  ['V8: status on the page', 'new', 'text-caution', 'bg-page'],
  ['V8: filled status', 'new', 'text-negative-on-solid', 'bg-negative-solid'],
  ['V8: filled status, to watch', 'new', 'text-caution-on-solid', 'bg-caution-solid'],
  ['V8: filled status, done', 'new', 'text-positive-on-solid', 'bg-positive-solid'],
  ['V8: filled status, planned', 'new', 'text-info-on-solid', 'bg-info-solid'],
  ['V8: filled status, rest', 'new', 'text-rest-on-solid', 'bg-rest-solid'],
  ['V8: filled status, without follow-up', 'new', 'text-neutral-on-solid', 'bg-neutral-solid'],
  ['V8: message of the page, title of a card', 'new', 'text-foreground', 'bg-white'],
  ['V8: tab that is not chosen', 'new', 'text-muted-foreground', 'bg-sunken'],
  // The families of Tailwind that pages wrote by hand, as they are painted until converted.
  ['by hand: green chip', 'new', 'text-green-800', 'bg-green-100'],
  ['by hand: emerald chip', 'new', 'text-emerald-700', 'bg-emerald-50'],
  ['by hand: amber chip', 'new', 'text-amber-800', 'bg-amber-100'],
  ['by hand: red chip', 'new', 'text-red-700', 'bg-red-50'],
  ['by hand: blue chip', 'new', 'text-blue-800', 'bg-blue-100'],
  ['by hand: violet chip', 'new', 'text-violet-700', 'bg-violet-100'],
  ['by hand: grey chip', 'new', 'text-slate-700', 'bg-slate-100'],
  ['by hand: grey hint on a card', 'new', 'text-slate-500', 'bg-white'],
  ['by hand: grey hint on the page', 'new', 'text-slate-500', 'bg-paper-50'],
  ['by hand: grey text', 'new', 'text-slate-600', 'bg-slate-50'],
  ['by hand: text on a dark block', 'new', 'text-slate-200', 'bg-slate-900'],
  ['by hand: coloured text on a card', 'new', 'text-green-600', 'bg-white'],
  ['V8: a category', 'new', 'text-category-4-ink', 'bg-category-4'],
  ['V8: a warning note', 'new', 'text-accent-foreground', 'bg-caution-soft'],
];

const CONTROL_PAIRS: Pair[] = [
  ['field border on a card', '1.23', 'border-input', 'bg-white'],
  ['field border on the page', '1.12', 'border-input', 'bg-paper-50'],
  ['focus ring on a card', '4.68', 'ring-ring', 'bg-white'],
  ['focus ring of the hand-written fields', '2.56', 'ring-navy-500', 'bg-white'],
  ['focus ring of the dashboard cards', 'no colour', 'ring-ambre-400', 'bg-paper-50'],
  ['delete icon in a table', '2.62', 'text-destructive/70', 'bg-white'],
  ['V8: field border on the page', 'new', 'border-control', 'bg-page'],
  ['V8: the book drawn on the mark of Klasso', 'new', 'text-card', 'bg-spark'],
  ['V8: the main button of the public site, on its dark band', 'new', 'bg-card', 'bg-night'],
  ['V8: dot of a status', 'new', 'bg-positive-dot', 'bg-white'],
  ['V8: dot of a status to watch', 'new', 'bg-caution-dot', 'bg-white'],
  ['V8: dot of a status, on the page', 'new', 'bg-info-dot', 'bg-page'],
  ['V8: field border under the pointer', 'new', 'border-control-strong', 'bg-white'],
  ['V8: shape of a confirmation in a toast', 'new', 'text-positive-dot', 'bg-night'],
  ['V8: shape of a failure in a toast', 'new', 'text-negative-dot', 'bg-night'],
  ['V8: shape of a note in a toast', 'new', 'text-info-dot', 'bg-night'],
  ['V8: focus of the close button of a toast', 'new', 'ring-on-night', 'bg-night'],
  ['V8: focus of the chosen entry of the menu', 'new', 'ring-on-night', 'bg-night-active'],
  ['V8: outline of the search of the top bar', 'new', 'border-control', 'bg-page'],
  ['V8: close button of the demo notice', 'new', 'text-info', 'bg-info-soft'],
  ['landing: outline of the plan most chosen', 'new', 'border-primary', 'bg-sunken'],
  ['landing: outlined button of the dark band', 'new', 'border-on-night-muted', 'bg-night'],
  ['landing: tick of what every plan includes', 'new', 'text-positive', 'bg-sunken'],
  ['landing: keyboard focus on the dark band', 'new', 'ring-on-night', 'bg-night'],
];

describe.each([
  ['text', TEXT, TEXT_PAIRS],
  ['controls', CONTROL, CONTROL_PAIRS],
] as const)('contrast of %s reaches %s:1', (_, minimum, pairs) => {
  for (const [use, before, foreground, background, surface] of pairs) {
    const now = measureOrZero(foreground, background, surface);
    it(`${use}: ${before} before, ${now.toFixed(2)} now (${foreground} on ${background})`, () => {
      expect(now).toBeGreaterThanOrEqual(minimum);
    });
  }
});

function measureOrZero(...pair: Parameters<typeof measure>): number {
  try {
    return measure(...pair);
  } catch {
    return 0;
  }
}

describe('colour classes', () => {
  const FAMILIES =
    'navy|ambre|ink|paper|terracotta|ochre|olive|teal-deep|rose-dust|surface|primary|secondary|destructive|muted|accent|card|popover|page|sunken|night|on-night|hairline|control|disabled|scrim|spark|positive|caution|negative|info|rest|neutral|category';
  const COLOUR_CLASS = new RegExp(
    `(?<=[\\s"'\`:])(?:bg|text|border|ring|from|to|via|fill|stroke|divide|decoration|accent|outline|placeholder)-(?:${FAMILIES})(?:-[a-z0-9]+)*(?:/\\d+)?(?=[\\s"'\`])`,
    'g',
  );

  function usedClasses(): string[] {
    const files = ['app', 'components', 'lib'].flatMap((folder) =>
      readdirSync(join(WEB, folder), { recursive: true, encoding: 'utf8' })
        .filter((file) => /\.tsx?$/.test(file) && !file.includes('__tests__'))
        .map((file) => join(WEB, folder, file)),
    );
    const found = files.flatMap((file) => {
      const code = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/ .*$/gm, '');
      return Array.from(code.matchAll(COLOUR_CLASS), ([name]) => name);
    });
    return [...new Set(found)].sort();
  }

  it('all exist: Tailwind drops an unknown shade or opacity without a word', async () => {
    const classes = usedClasses();
    expect(classes.length).toBeGreaterThan(50);
    const config: Config = { ...tailwindConfig, content: [{ raw: classes.join(' ') }] };
    const { css } = await postcss([tailwindcss(config)]).process('@tailwind utilities;', {
      from: undefined,
    });
    const missing = classes.filter((name) => !css.includes(`.${name.replace('/', '\\/')}`));
    expect(missing).toEqual([]);
  });
});
