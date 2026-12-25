/** For a browser only: the web site, and the web version of the phone app. */

/** Longest side of a portrait: sharp on a large screen, about 50 KB. */
export const PORTRAIT_SIDE = 512;
/** Of a photo that fills a screen, or a page of a report: about 400 KB. */
export const PHOTO_SIDE = 1600;
/** Of a photographed page, whose small print is still read: about 800 KB. */
export const PAGE_SIDE = 2200;

const JPEG_QUALITY = 0.85;
/** JPEG has no transparency: without a background, what was transparent turns black. */
const BACKGROUND = 'white';

/**
 * Redraws a photo as a light JPEG. The new file has none of the metadata of the
 * original, among which a phone writes where the photo was taken.
 * Rejects when the browser cannot read the file as an image.
 */
export async function resizeImage(photo: File, longestSide: number): Promise<File> {
  // The rotation of a phone photo is in the metadata: it must be applied before they are lost.
  const image = await createImageBitmap(photo, { imageOrientation: 'from-image' });
  const scale = Math.min(1, longestSide / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));

  const context = canvas.getContext('2d');
  if (!context) throw new Error('This browser cannot draw images');
  context.fillStyle = BACKGROUND;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY),
  );
  if (!blob) throw new Error('This browser cannot write JPEG images');
  return new File([blob], 'photo.jpg', { type: blob.type });
}

/** A document or a film goes as it is: only a photo is redrawn. */
export function lightened(file: File, longestSide: number): Promise<File> {
  return file.type.startsWith('image/') ? resizeImage(file, longestSide) : Promise.resolve(file);
}
