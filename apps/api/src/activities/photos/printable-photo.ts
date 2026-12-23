import { cleanJpeg, isJpeg } from './jpeg';
import { cleanPng, isPng } from './png';

export interface PrintablePhoto {
  file: Buffer;
  /** The memory it takes once opened, in bytes. */
  weight: number;
}

/**
 * A photo the PDF library can draw. That library trusts the pictures it is
 * given: a damaged or a forged one stops the server, or keeps it busy for ever.
 * So each is checked first, whoever sent it. Null when it cannot be printed, or
 * takes more than the room left.
 */
export async function toPrintable(file: Buffer, room: number): Promise<PrintablePhoto | null> {
  if (isPng(file)) return cleanPng(file, room);
  const picture = isJpeg(file) ? cleanJpeg(file) : null;
  if (!picture || picture.length > room) return null;
  return { file: picture, weight: picture.length };
}
