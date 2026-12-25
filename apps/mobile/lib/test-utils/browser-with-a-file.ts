import { Platform } from 'react-native';

/** What a photo weighs once the browser below has drawn it again. */
export const REDRAWN = 'light';

/** The web version of the app, where the person chooses this file. Any photo is drawn as "light". */
export function inBrowserWith(file: File, readsImages = true) {
  jest.replaceProperty(Platform, 'OS', 'web');
  const chooser = {
    files: [file],
    onchange: null as (() => void) | null,
    click: () => chooser.onchange?.(),
  };
  const canvas = {
    width: 0,
    height: 0,
    getContext: () => ({ fillRect: jest.fn(), drawImage: jest.fn() }),
    toBlob: (done: (blob: Blob) => void, type: string) => done(new Blob([REDRAWN], { type })),
  };
  Object.assign(globalThis, {
    document: { createElement: (tag: string) => (tag === 'canvas' ? canvas : chooser) },
    createImageBitmap: async () => {
      if (!readsImages) throw new Error('The source image could not be decoded.');
      return { width: 4000, height: 3000, close: jest.fn() };
    },
  });
  return canvas;
}

/** Back to a phone, after each test. */
export function leaveBrowser(): void {
  jest.restoreAllMocks();
  Reflect.deleteProperty(globalThis, 'document');
  Reflect.deleteProperty(globalThis, 'createImageBitmap');
}
