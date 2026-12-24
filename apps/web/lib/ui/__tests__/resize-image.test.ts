import { afterEach, describe, expect, it, vi } from 'vitest';

import { browserThatCannotRead, browserThatDraws } from '@/lib/test-utils/browser-that-draws';

import { readyToSend, resizeImage } from '../resize-image';

const fromPhone = new File(['heavy, with the place it was taken'], 'IMG_2041.png', {
  type: 'image/png',
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('resizeImage', () => {
  it.each([
    ['a landscape', 4000, 3000, 512, 384],
    ['a portrait', 3000, 4000, 384, 512],
    ['a very long one', 6000, 3, 512, 1],
    ['one already small', 200, 100, 200, 100],
  ])('brings %s to 512 pixels at most, without distorting it', async (_, w, h, width, height) => {
    const { drawn } = browserThatDraws(w, h);

    await resizeImage(fromPhone, 512);

    expect(drawn()).toMatchObject({ width, height });
  });

  it('makes a new JPEG, which carries nothing of the original file', async () => {
    browserThatDraws();

    const photo = await resizeImage(fromPhone, 512);

    expect(photo.type).toBe('image/jpeg');
    expect(photo.name).toBe('photo.jpg');
    expect(await photo.text()).toBe('light');
  });

  it('keeps a photo taken with the phone upright', async () => {
    const { decode } = browserThatDraws();

    await resizeImage(fromPhone, 512);

    expect(decode).toHaveBeenCalledWith(fromPhone, { imageOrientation: 'from-image' });
  });

  it('fails on a file that is not an image', async () => {
    browserThatCannotRead();

    await expect(resizeImage(fromPhone, 512)).rejects.toThrow('could not be decoded');
  });
});

describe('a file that somebody chose', () => {
  it('is redrawn at the size of a screen when it is a photo', async () => {
    const { drawn } = browserThatDraws(4000, 3000);

    const sent = await readyToSend(fromPhone);

    expect(drawn()).toMatchObject({ width: 1600, height: 1200 });
    expect(await sent.text()).toBe('light');
  });

  it.each(['application/pdf', 'video/mp4'])('goes as it is otherwise (%s)', async (type) => {
    const file = new File(['whole'], 'file', { type });

    expect(await readyToSend(file)).toBe(file);
  });

  it('is refused with what to do when it cannot be opened', async () => {
    browserThatCannotRead();

    await expect(readyToSend(fromPhone)).rejects.toMatchObject({
      code: 'PHOTO_UNREADABLE',
      message: 'Cette image ne peut pas être lue. Choisissez une photo JPEG, PNG ou WebP.',
    });
  });
});
