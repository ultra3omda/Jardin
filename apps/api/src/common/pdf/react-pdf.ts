import { join } from 'node:path';

import {
  Children,
  createElement,
  type ComponentType,
  type ReactElement,
  type ReactNode,
} from 'react';

import { hasArabic, joinLamAlef, startsInArabic } from './arabic-text';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Style = Record<string, any>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Primitive = ComponentType<any>;

/** What the templates draw with. They receive it: the library cannot be imported from here. */
export interface ReactPdfPrimitives {
  Document: Primitive;
  Page: Primitive;
  View: Primitive;
  Text: Primitive;
  Image: Primitive;
  StyleSheet: { create: <T extends Record<string, Style>>(styles: T) => T };
}

export interface ReactPdf extends ReactPdfPrimitives {
  renderToBuffer: (document: ReactElement) => Promise<Buffer>;
}

interface FontChoice {
  fontFamily: string;
  fontWeight: number;
}

interface Library extends ReactPdf {
  Font: {
    register: (font: { family: string; fonts: { src: string; fontWeight: number }[] }) => void;
    load: (choice: FontChoice) => Promise<void>;
    getFont: (choice: FontChoice) => {
      data: { hasGlyphForCodePoint: (codePoint: number) => boolean } | null;
    };
  };
}

type CanDraw = (character: string) => boolean;

interface TextProps {
  style?: Style | Style[];
  children?: ReactNode;
}

const ARABIC_FONT = 'Klasso Arabic';
const FONTS = join(__dirname, '../../../assets/fonts');
const REGULAR = 400;
const BOLD = 700;

// `@react-pdf/renderer` is pure ESM and the API is compiled to CommonJS, where
// TypeScript turns `import()` into a `require` that fails. Hidden from the
// compiler, this stays the real `import()` of Node.
const importModule = new Function('name', 'return import(name)') as <T>(name: string) => Promise<T>;

let loading: Promise<ReactPdf> | null = null;

/** The PDF library, loaded once, whose `Text` can write Arabic. */
export function loadReactPdf(): Promise<ReactPdf> {
  loading ??= importModule<Library>('@react-pdf/renderer').then(withArabic);
  return loading;
}

/**
 * Teaches the library Arabic, so that no template has to think about it: the
 * built-in fonts of a PDF have no Arabic letter and would print other signs.
 */
export async function withArabic(library: Library): Promise<ReactPdf> {
  library.Font.register({
    family: ARABIC_FONT,
    fonts: [
      { src: join(FONTS, 'KlassoArabic-Regular.ttf'), fontWeight: REGULAR },
      { src: join(FONTS, 'KlassoArabic-Bold.ttf'), fontWeight: BOLD },
    ],
  });
  // Both weights draw the same characters.
  const regular = { fontFamily: ARABIC_FONT, fontWeight: REGULAR };
  await library.Font.load(regular);
  const font = library.Font.getFont(regular).data;
  const canDraw: CanDraw = (character) =>
    font?.hasGlyphForCodePoint(character.codePointAt(0) ?? 0) ?? false;

  return { ...library, Text: arabicReady(library.Text, canDraw) };
}

/** Takes strings and numbers, not another `Text`: a line in two fonts comes out wrong. */
function arabicReady(Text: Primitive, canDraw: CanDraw): Primitive {
  return function ArabicReadyText({ style, children, ...props }: TextProps) {
    const text = Children.toArray(children).join('');
    if (!hasArabic(text)) return createElement(Text, { ...props, style }, children);
    return createElement(
      Text,
      { ...props, style: arabicStyle(text, style) },
      drawable(joinLamAlef(text), canDraw),
    );
  };
}

/**
 * Leaves out what the font cannot draw, such as an emoji: the library would
 * take another font for it, and get the letters around it wrong.
 */
function drawable(text: string, canDraw: CanDraw): string {
  return text.replace(/[^\n]/gu, (character) => {
    if (canDraw(character)) return character;
    return /\s/.test(character) ? ' ' : '';
  });
}

/** The text keeps the side its template gives it: the page is laid out in French. */
function arabicStyle(text: string, style: TextProps['style']): Style {
  const given: Style = Object.assign({}, ...[style].flat());
  const isBold =
    /bold/i.test(`${given.fontFamily} ${given.fontWeight}`) || given.fontWeight >= BOLD;
  return {
    ...given,
    fontFamily: ARABIC_FONT,
    fontStyle: 'normal',
    ...(isBold && { fontWeight: BOLD }),
    ...(startsInArabic(text) && { direction: 'rtl', textAlign: given.textAlign ?? 'left' }),
  };
}
