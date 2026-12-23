import { inflateRawSync } from 'node:zlib';

const END_OF_DIRECTORY = Buffer.from('PK\x05\x06', 'latin1');
const DIRECTORY_ENTRY = 0x02014b50;
const NOT_COMPRESSED = 0;
const LOCAL_HEADER_BYTES = 30;
const DIRECTORY_ENTRY_BYTES = 46;

/** What opening an archive would take is more than what is allowed. */
export class ArchiveTooBigError extends Error {}

/**
 * Checks that the files of a zip archive hold in `limit` bytes once opened. They
 * are really opened, because the size an archive declares may be a lie.
 */
export function assertArchiveFits(archive: Buffer, limit: number): void {
  const end = archive.lastIndexOf(END_OF_DIRECTORY);
  if (end === -1) throw new Error('This file is not a zip archive');

  let entry = archive.readUInt32LE(end + 16);
  let left = limit;
  for (let remaining = archive.readUInt16LE(end + 10); remaining > 0; remaining -= 1) {
    if (archive.readUInt32LE(entry) !== DIRECTORY_ENTRY) throw new Error('This archive is damaged');
    left -= openedSize(archive, entry, left);
    entry +=
      DIRECTORY_ENTRY_BYTES +
      archive.readUInt16LE(entry + 28) +
      archive.readUInt16LE(entry + 30) +
      archive.readUInt16LE(entry + 32);
  }
}

function openedSize(archive: Buffer, entry: number, limit: number): number {
  const method = archive.readUInt16LE(entry + 10);
  const packedSize = archive.readUInt32LE(entry + 20);
  const header = archive.readUInt32LE(entry + 42);
  const names = archive.readUInt16LE(header + 26) + archive.readUInt16LE(header + 28);
  const start = header + LOCAL_HEADER_BYTES + names;
  const packed = archive.subarray(start, start + packedSize);
  if (packed.length > limit) throw new ArchiveTooBigError();
  if (method === NOT_COMPRESSED) return packed.length;

  try {
    return inflateRawSync(packed, { maxOutputLength: Math.max(limit, 1) }).length;
  } catch (error) {
    if (error instanceof RangeError) throw new ArchiveTooBigError();
    throw error;
  }
}
