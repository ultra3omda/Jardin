import { vi } from 'vitest';

/** What the canvas of `browserThatDraws` gives for any photo. */
export const LIGHT_PHOTO = 'light';

/**
 * A browser that opens a photo of that size, and draws it again. jsdom can neither decode nor draw.
 * `drawn()` is the last canvas that was used; undone by `vi.restoreAllMocks` and `unstubAllGlobals`.
 */
export function browserThatDraws(width = 4000, height = 3000) {
  const drawImage = vi.fn();
  const decode = vi.fn(async () => ({ width, height, close: vi.fn() }));
  vi.stubGlobal('createImageBitmap', decode);
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (
    this: HTMLCanvasElement,
  ) {
    return { canvas: this, drawImage, fillRect: vi.fn() } as unknown as null;
  });
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((done, type) =>
    done(new Blob([LIGHT_PHOTO], { type })),
  );
  return {
    decode,
    drawn: () => (drawImage.mock.contexts.at(-1) as { canvas: HTMLCanvasElement }).canvas,
  };
}

/** A browser that cannot open the file as an image, because it is not one or is damaged. */
export function browserThatCannotRead() {
  vi.stubGlobal('createImageBitmap', async () => {
    throw new DOMException('The source image could not be decoded.', 'InvalidStateError');
  });
}
