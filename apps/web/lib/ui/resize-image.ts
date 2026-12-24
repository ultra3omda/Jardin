/** Longest side of a portrait: sharp on a large screen, about 50 KB. */
const PORTRAIT_SIDE = 512;
const JPEG_QUALITY = 0.85;
/** JPEG has no transparency: without a background, what was transparent turns black. */
const BACKGROUND = 'white';

/**
 * Redraws a photo as a light JPEG. The new file has none of the metadata of the
 * original, among which a phone writes where the photo was taken.
 * Rejects when the browser cannot read the file as an image.
 */
export async function resizeImage(photo: File, longestSide = PORTRAIT_SIDE): Promise<File> {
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
