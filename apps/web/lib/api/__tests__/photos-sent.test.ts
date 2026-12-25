import { afterEach, expect, it, vi } from 'vitest';

import { LIGHT_PHOTO, browserThatDraws } from '@/lib/test-utils/browser-that-draws';

import { uploadReportPhoto } from '../activity-reports';
import { uploadHomeworkAttachment } from '../homework';
import { uploadJournalPhoto } from '../journal';
import { uploadObservationMedia } from '../observations';

const SLOT = { uploadUrl: 'https://storage.test/put', finalUrl: 'https://files.test/1.jpg' };
const fromPhone = new File(['heavy, with the place it was taken'], 'IMG_2041.png', {
  type: 'image/png',
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

// Everybody who has its address can open it, and its metadata say where the child was.
it.each([
  ['the journal', uploadJournalPhoto],
  ['a report', (token: string, file: File) => uploadReportPhoto(token, 'a1', file)],
  ['an observation', uploadObservationMedia],
  ['a homework', uploadHomeworkAttachment],
])('a photo of %s leaves the browser light, and without its metadata', async (_, send) => {
  browserThatDraws();
  const server = vi.fn<typeof fetch>(async () => new Response(JSON.stringify(SLOT)));
  vi.stubGlobal('fetch', server);

  await send('token', fromPhone);

  const [slot, storage] = server.mock.calls.map(([, init]) => init!);
  // The storage takes this weight and no other: it is not the one of the photo that was chosen.
  expect(JSON.parse(String(slot.body))).toEqual({
    contentType: 'image/jpeg',
    size: LIGHT_PHOTO.length,
  });
  expect(storage.headers).toEqual({ 'Content-Type': 'image/jpeg' });
  expect(await (storage.body as File).text()).toBe(LIGHT_PHOTO);
});
