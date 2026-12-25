import { afterEach, describe, expect, it, vi } from 'vitest';

import { sendCircular } from '../calendar';
import { sendBrandingPicture } from '../client';
import { sendContractFile } from '../commercial';
import { uploadHomeworkAttachment } from '../homework';
import { uploadObservationMedia } from '../observations';
import { uploadStudentPhoto } from '../students';

const PLACE = {
  uploadUrl: 'https://storage.test/put',
  finalUrl: 'https://files.test/1',
  fileKey: 'contracts/1.pdf',
};
const PDF = 'application/pdf';

/** What the server is asked: first a link, then the file at this link. */
function serverThat(answers: () => Response) {
  const server = vi.fn<typeof fetch>(async () => answers());
  vi.stubGlobal('fetch', server);
  return server;
}

/** Letters of two bytes: the storage counts bytes. */
const fileOf = (type: string) => new File(['é'.repeat(50)], 'fichier', { type });
const BYTES = 100;

afterEach(() => {
  vi.unstubAllGlobals();
});

// The storage refuses a file of any other type, or of any other weight. Photos that are redrawn
// first are in photos-sent.test.ts.
describe.each([
  {
    what: 'the photo of a pupil',
    type: 'image/webp',
    path: '/api/students/s1/photo-upload-url',
    send: (token: string, file: File) => uploadStudentPhoto(token, 's1', file),
    gives: PLACE.finalUrl,
  },
  {
    what: 'a film',
    type: 'video/mp4',
    path: '/api/observations/media-upload-url',
    send: uploadObservationMedia,
    gives: expect.objectContaining({ url: PLACE.finalUrl }),
  },
  {
    what: 'the document of a homework',
    type: PDF,
    path: '/api/homework/attachment-upload-url',
    send: uploadHomeworkAttachment,
    gives: PLACE.finalUrl,
  },
  {
    what: 'a circular',
    type: PDF,
    path: '/api/calendar/attachment-upload-url',
    send: sendCircular,
    gives: PLACE.finalUrl,
  },
  {
    what: 'a signed contract',
    type: PDF,
    path: '/api/commercial/contracts/upload-url',
    send: sendContractFile,
    more: { fileName: 'fichier' },
    gives: PLACE.fileKey,
  },
  {
    what: 'a logo',
    type: 'image/svg+xml',
    path: '/api/admin/tenant/branding/upload-url',
    send: (token: string, file: File) => sendBrandingPicture(token, 'logo', file),
    more: { kind: 'logo' },
    gives: PLACE.finalUrl,
  },
  {
    what: 'the icon of the tabs',
    type: 'image/x-icon',
    path: '/api/admin/tenant/branding/upload-url',
    send: (token: string, file: File) => sendBrandingPicture(token, 'favicon', file),
    more: { kind: 'favicon' },
    gives: PLACE.finalUrl,
  },
])('$what', ({ type, path, send, more, gives }) => {
  it('is announced as it leaves', async () => {
    const server = serverThat(() => new Response(JSON.stringify(PLACE)));
    const file = fileOf(type);

    expect(await send('token', file)).toEqual(gives);

    const [[askedAt, asked], [sentTo, sent]] = server.mock.calls as [string, RequestInit][];
    expect(askedAt).toBe(path);
    expect(JSON.parse(String(asked!.body))).toEqual({ ...more, contentType: type, size: BYTES });
    expect(sentTo).toBe(PLACE.uploadUrl);
    expect(sent!.headers).toEqual({ 'Content-Type': type });
    expect(sent!.body).toBe(file);
  });

  it('stays where it is when it is refused', async () => {
    const refusal = { code: 'UPLOAD_TOO_LARGE', message: 'Trop lourd.', megabytes: 20 };
    const server = serverThat(() => new Response(JSON.stringify(refusal), { status: 413 }));

    await expect(send('token', fileOf(type))).rejects.toMatchObject({
      status: 413,
      code: 'UPLOAD_TOO_LARGE',
    });
    expect(server).toHaveBeenCalledTimes(1);
  });
});
