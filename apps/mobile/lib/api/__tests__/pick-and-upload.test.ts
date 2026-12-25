/** Files chosen in the web version of the app. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));

import { inBrowserWith, leaveBrowser, REDRAWN } from '@/lib/test-utils/browser-with-a-file';
import { empty, installFakeApi, json } from '@/lib/test-utils/fake-api';

import { pickAndUploadAttachment } from '../homework';
import { pickAndUploadJournalPhoto } from '../journal';
import { pickAndUploadLogo } from '../branding';

const STORAGE = 'https://storage.test/put';
const ADDRESS = 'https://files.test/1.jpg';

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

afterEach(leaveBrowser);

it('sends a photo light, and without the place where it was taken', async () => {
  const canvas = inBrowserWith(fromPhone());
  const api = server();

  expect(await pickAndUploadJournalPhoto()).toBe(ADDRESS);

  expect(canvas).toMatchObject({ width: 1600, height: 1200 });
  // The storage takes the weight announced, and no other: that of the photo once redrawn.
  expect(api.calls[0]?.body).toEqual({ contentType: 'image/jpeg', size: REDRAWN.length });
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

  expect(api.calls[0]?.body).toMatchObject({ contentType: type, size: 'whole'.length });
});

it.each([
  [
    413,
    { code: 'UPLOAD_TOO_LARGE', megabytes: 20 },
    'Ce fichier dépasse 20 Mo. Choisissez-en un plus léger.',
  ],
  [
    403,
    { code: 'DEMO_TAKES_NO_FILE' },
    "Cette école de démonstration n'accepte pas de fichiers. Dans la vôtre, vous pourrez en ajouter.",
  ],
])('says why the school does not take a file (%i), which stays here', async (status, why, said) => {
  inBrowserWith(new File(['whole'], 'fiche.pdf', { type: 'application/pdf' }));
  const api = installFakeApi({
    'POST /api/homework/attachment-upload-url': () => json(status, why),
  });

  await expect(pickAndUploadAttachment()).rejects.toThrow(said);

  expect(api.calls).toHaveLength(1);
});

it('says what to choose instead of a file that is not a photo, and sends nothing', async () => {
  inBrowserWith(fromPhone(), false);
  const api = server();

  await expect(pickAndUploadJournalPhoto()).rejects.toThrow(
    'Cette image ne peut pas être lue. Choisissez une photo JPEG, PNG ou WebP.',
  );
  expect(api.calls).toEqual([]);
});
