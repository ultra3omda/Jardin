import { afterEach, describe, expect, it, vi } from 'vitest';

import { resizeImage } from '../resize-image';

const drawImage = vi.fn();
const canvasOf = () => drawImage.mock.contexts.at(-1) as { canvas: HTMLCanvasElement };

/** A browser that reads a photo of that size. jsdom can neither decode nor draw. */
function browserReading(width: number, height: number) {
  const decode = vi.fn(async () => ({ width, height, close: vi.fn() }));
  vi.stubGlobal('createImageBitmap', decode);
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (
    this: HTMLCanvasElement,
  ) {
    return { canvas: this, drawImage, fillRect: vi.fn() } as unknown as null;
  });
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((done, type) =>
    done(new Blob(['light'], { type })),
  );
  return decode;
}

const fromPhone = new File(['heavy, with the place it was taken'], 'IMG_2041.png', {
  type: 'image/png',
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  drawImage.mockClear();
});

describe('resizeImage', () => {
  it.each([
    ['a landscape', 4000, 3000, 512, 384],
    ['a portrait', 3000, 4000, 384, 512],
    ['a very long one', 6000, 3, 512, 1],
    ['one already small', 200, 100, 200, 100],
  ])('brings %s to 512 pixels at most, without distorting it', async (_, w, h, width, height) => {
    browserReading(w, h);

    await resizeImage(fromPhone);

    expect(canvasOf().canvas).toMatchObject({ width, height });
  });

  it('makes a new JPEG, which carries nothing of the original file', async () => {
    browserReading(4000, 3000);

    const photo = await resizeImage(fromPhone);

    expect(photo.type).toBe('image/jpeg');
    expect(photo.name).toBe('photo.jpg');
    expect(await photo.text()).toBe('light');
  });

  it('keeps a photo taken with the phone upright', async () => {
    const decode = browserReading(4000, 3000);

    await resizeImage(fromPhone);

    expect(decode).toHaveBeenCalledWith(fromPhone, { imageOrientation: 'from-image' });
  });

  it('fails on a file that is not an image', async () => {
    vi.stubGlobal('createImageBitmap', async () => {
      throw new DOMException('The source image could not be decoded.', 'InvalidStateError');
    });

    await expect(resizeImage(fromPhone)).rejects.toThrow('could not be decoded');
  });
});
