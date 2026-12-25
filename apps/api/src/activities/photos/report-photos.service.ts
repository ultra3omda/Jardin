import { Injectable, Logger } from '@nestjs/common';

import { toPrintable } from './printable-photo';

const MEGABYTE = 1024 * 1024;
const AT_A_TIME = 4;

export interface PhotoLimits {
  /** The largest file received for one photo. */
  photoBytes: number;
  /** The memory taken by all the photos of one report, once opened. */
  reportBytes: number;
  /** The time given to all of them together. */
  milliseconds: number;
}

const LIMITS: PhotoLimits = {
  photoBytes: 10 * MEGABYTE,
  reportBytes: 40 * MEGABYTE,
  milliseconds: 10_000,
};

/** The whole of it, or null when there is too much: the rest is then not received. */
async function contentOf(
  body: ReadableStream<Uint8Array>,
  maxBytes: number,
): Promise<Buffer | null> {
  const reader = body.getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (let part = await reader.read(); !part.done; part = await reader.read()) {
    size += part.value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      return null;
    }
    parts.push(part.value);
  }
  return Buffer.concat(parts);
}

/** Fetches the photos of a report to print them, from addresses already checked. */
@Injectable()
export class ReportPhotosService {
  private readonly logger = new Logger(ReportPhotosService.name);

  /** Those that can be printed, in the same order: a report is worth reading without the others. */
  async read(addresses: readonly string[], limits: PhotoLimits = LIMITS): Promise<Buffer[]> {
    const deadline = AbortSignal.timeout(limits.milliseconds);
    const photos: Buffer[] = [];
    let room = limits.reportBytes;
    for (let i = 0; i < addresses.length; i += AT_A_TIME) {
      const files = await Promise.all(
        addresses
          .slice(i, i + AT_A_TIME)
          .map((address) => this.receive(address, limits.photoBytes, deadline)),
      );
      for (const file of files) {
        const photo = file && (await toPrintable(file, room));
        if (!photo) continue;
        room -= photo.weight;
        photos.push(photo.file);
      }
    }
    if (photos.length < addresses.length) {
      this.logger.warn(`${addresses.length - photos.length} photo(s) left out of a printed report`);
    }
    return photos;
  }

  private async receive(
    address: string,
    maxBytes: number,
    signal: AbortSignal,
  ): Promise<Buffer | null> {
    try {
      // Our storage never sends elsewhere: an answer that does is not followed.
      const response = await fetch(address, { redirect: 'error', signal });
      return response.ok && response.body ? await contentOf(response.body, maxBytes) : null;
    } catch (error) {
      const reason = error instanceof Error ? error.name : 'unknown';
      this.logger.warn(`A photo of a report could not be received (${reason})`);
      return null;
    }
  }
}
