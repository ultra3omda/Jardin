import { describe, expect, it } from 'vitest';

import {
  cameraNotes,
  heldSideways,
  JPEG,
  jpegSegment,
  jpegWith,
  PNG,
  PNG_END,
  pngChunk,
  pngHeader,
  pngOf,
  pngPixels,
  PROGRESSIVE_JPEG,
  WEBP,
} from '../../../test/support/pictures';
import { toPrintable } from './printable-photo';

const ROOM = 1_000_000;
const HUGE = 0x7fffffff;
/** Read as a negative number, it sends the reader back to where it comes from. */
const BACKWARDS = 0xfffffff4;

describe('toPrintable', () => {
  it('keeps which way up a photo was taken, but not where', async () => {
    const place = { tag: 0x010e, type: 2, count: 4, value: Buffer.from('Sfax') };

    const photo = await toPrintable(jpegWith(cameraNotes(place, heldSideways(6))), ROOM);

    expect(photo?.file.includes(cameraNotes(heldSideways(6)))).toBe(true);
    expect(photo?.file.includes('Sfax')).toBe(false);
  });

  it('keeps all that draws a JPEG, sharpened step by step or not', async () => {
    const plain = await toPrintable(JPEG, ROOM);
    const progressive = await toPrintable(PROGRESSIVE_JPEG, ROOM);

    // Only the first note, which every file has, is taken away: 18 bytes.
    expect(plain?.file.subarray(2)).toEqual(JPEG.subarray(20));
    expect(progressive?.file.subarray(2)).toEqual(PROGRESSIVE_JPEG.subarray(20));
  });

  it('leaves behind what follows the end of a JPEG', async () => {
    const photo = await toPrintable(Buffer.concat([JPEG, Buffer.from('a film')]), ROOM);

    expect(photo?.file.includes('a film')).toBe(false);
  });

  it('forgets camera notes that announce more than they hold, wherever they are', async () => {
    const forged = cameraNotes({ tag: 0x010e, type: 3, count: HUGE, value: Buffer.alloc(4) });
    const amongPixels = Buffer.concat([JPEG.subarray(0, -2), forged, JPEG.subarray(-2)]);

    for (const file of [jpegWith(forged), amongPixels]) {
      const photo = await toPrintable(file, ROOM);
      expect(photo?.file.subarray(2)).toEqual(JPEG.subarray(20));
    }
  });

  it.each([
    ['cut before its end', JPEG.subarray(0, -10)],
    ['cut in its description', JPEG.subarray(0, 60)],
    ['with a frame longer than its content', jpegWith(jpegSegment(0xc0, Buffer.alloc(40)))],
    ['that starts again in the middle', jpegWith(Buffer.from([0xff, 0xd8, 0xff, 0xe1]))],
    ['without pixels', Buffer.from([0xff, 0xd8, 0xff, 0xd9])],
  ])('refuses a JPEG %s', async (_what, file) => {
    expect(await toPrintable(file, ROOM)).toBeNull();
  });

  it('keeps a PNG without what is written beside it', async () => {
    const file = pngOf(
      pngHeader(),
      pngChunk('tEXt', Buffer.from('Place\0Sfax')),
      pngHeader({ width: 60_000 }),
      pngPixels(),
      PNG_END,
    );

    expect((await toPrintable(file, ROOM))?.file).toEqual(PNG);
  });

  it.each([
    ['cut before its end', PNG.subarray(0, -20)],
    ['whose pixels are damaged', pngOf(pngHeader(), pngChunk('IDAT', Buffer.alloc(9)), PNG_END)],
    ['whose lines cannot be decoded', pngOf(pngHeader(), pngPixels(9), PNG_END)],
    ['with fewer pixels than announced', pngOf(pngHeader({ height: 3 }), pngPixels(), PNG_END)],
    ['without pixels', pngOf(pngHeader(), PNG_END)],
    ['without a header', pngOf(pngPixels(), PNG_END)],
    ['in several passes', pngOf(pngHeader({ interlaced: true }), pngPixels(), PNG_END)],
    [
      'that would fill the memory',
      pngOf(pngHeader({ width: 60_000, height: 60_000 }), pngPixels(), PNG_END),
    ],
    ['with a part that never ends', pngOf(pngHeader(), pngChunk('IDAT', Buffer.alloc(4), HUGE))],
    [
      'whose reading would never end',
      pngOf(pngHeader(), pngChunk('abcd', Buffer.alloc(4), BACKWARDS), PNG_END),
    ],
  ])('refuses a PNG %s', async (_what, file) => {
    expect(await toPrintable(file, ROOM)).toBeNull();
  });

  it.each([
    ['a WebP photo', WEBP],
    ['a drawing', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>')],
    ['a web page', Buffer.from('<!doctype html><title>404</title>')],
    ['an empty file', Buffer.alloc(0)],
  ])('refuses %s, which the PDF library cannot draw', async (_what, file) => {
    expect(await toPrintable(file, ROOM)).toBeNull();
  });

  it('refuses a photo that takes more than the room left, once opened', async () => {
    const pixelsOfPng = 18;

    expect((await toPrintable(PNG, pixelsOfPng))?.weight).toBe(pixelsOfPng);
    expect(await toPrintable(PNG, pixelsOfPng - 1)).toBeNull();
    expect(await toPrintable(JPEG, 100)).toBeNull();
  });
});
