import { inflateSync } from 'node:zlib';

/** What a PDF shows, for the texts in its built-in fonts. */
export function textOf(file: Buffer): string {
  const streams = [...file.toString('latin1').matchAll(/stream\n(.*?)\nendstream/gs)];
  const pages = streams.flatMap(([, data = '']) => {
    try {
      return inflateSync(Buffer.from(data, 'latin1')).toString('latin1');
    } catch {
      return []; // A picture.
    }
  });
  const lines = pages.flatMap((page) => page.match(/\[<.*?\] TJ/g) ?? []);
  return lines
    .map((line) =>
      [...line.matchAll(/<(\w*)>/g)]
        .map(([, hex = '']) => Buffer.from(hex, 'hex').toString('latin1'))
        .join(''),
    )
    .join(' ')
    .replace(/\s+/g, ' ');
}
