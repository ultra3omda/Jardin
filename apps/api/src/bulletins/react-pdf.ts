import type React from 'react';

import type { ReactPdfPrimitives } from './templates/bulletin-document';

export interface ReactPdfModule extends ReactPdfPrimitives {
  renderToBuffer: (element: React.ReactElement) => Promise<Buffer>;
}

// `@react-pdf/renderer` v4 is pure ESM and the API is compiled to CommonJS,
// where TypeScript turns `await import('x')` into a `require` that fails.
// Hidden from the compiler, this stays the real `import()` of Node.
const dynamicImport = new Function('p', 'return import(p)') as <T>(p: string) => Promise<T>;

let loading: Promise<ReactPdfModule> | null = null;

/** The PDF library, loaded once. */
export function loadReactPdf(): Promise<ReactPdfModule> {
  loading ??= dynamicImport<ReactPdfModule>('@react-pdf/renderer');
  return loading;
}
