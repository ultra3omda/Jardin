/** Files chosen in the web version of the app. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));

import { Platform } from 'react-native';

import { empty, installFakeApi, json } from '@/lib/test-utils/fake-api';

import { pickAndUploadAttachment } from '../homework';
import { pickAndUploadJournalPhoto } from '../journal';
import { pickAndUploadLogo } from '../branding';

const STORAGE = 'https://storage.test/put';
const ADDRESS = 'https://files.test/1.jpg';

/** A browser where the person chooses this file; it draws any photo as "light". */
function inBrowserWith(file: File, readsImages = true) {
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
    toBlob: (done: (blob: Blob) => void, type: string) => done(new Blob(['light'], { type })),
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

const server = () => {
  const slot = () => json(200, { uploadUrl: STORAGE, finalUrl: ADDRESS, expiresIn: 300 });
  return installFakeApi({
    'POST /api/journal/photo-upload-url': slot,
    'POST /api/homework/attachment-upload-url': slot,
    'POST /api/admin/tenant/branding/upload-url': slot,
    'PUT /put': () => empty(200),
  });
};
const fromPhone = () => new File(['heavy, with its place'], 'IMG_2041.png', { type: 'image/png' });

afterEach(() => {
  jest.restoreAllMocks();
  Reflect.deleteProperty(globalThis, 'document');
  Reflect.deleteProperty(globalThis, 'createImageBitmap');
});

it('sends a photo light, and without the place where it was taken', async () => {
  const canvas = inBrowserWith(fromPhone());
  const api = server();

  expect(await pickAndUploadJournalPhoto()).toBe(ADDRESS);

  expect(canvas).toMatchObject({ width: 1600, height: 1200 });
  expect(api.calls[0]?.body).toEqual({ contentType: 'image/jpeg' });
  expect(api.calls[1]?.contentType).toBe('image/jpeg');
});

it('keeps the small print of a photographed page', async () => {
  const canvas = inBrowserWith(fromPhone());
  server();

  await pickAndUploadAttachment();

  expect(canvas).toMatchObject({ width: 2200, height: 1650 });
});

it.each([
  ['a document', pickAndUploadAttachment, 'application/pdf'],
  ['a logo, which may be transparent', pickAndUploadLogo, 'image/png'],
])('sends %s as it is', async (_name, send, type) => {
  inBrowserWith(new File(['whole'], 'file', { type }));
  const api = server();

  expect(await send()).toBe(ADDRESS);

  expect(api.calls[0]?.body).toMatchObject({ contentType: type });
});

it('says what to choose instead of a file that is not a photo, and sends nothing', async () => {
  inBrowserWith(fromPhone(), false);
  const api = server();

  await expect(pickAndUploadJournalPhoto()).rejects.toThrow(
    'Cette image ne peut pas être lue. Choisissez une photo JPEG, PNG ou WebP.',
  );
  expect(api.calls).toEqual([]);
});
