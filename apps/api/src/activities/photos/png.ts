import { promisify } from 'node:util';
import { inflate } from 'node:zlib';

import type { PrintablePhoto } from './printable-photo';

const open = promisify<Buffer, { maxOutputLength: number }, Buffer>(inflate);

const START = Buffer.from('\x89PNG\r\n\x1a\n', 'latin1');
const HEAD_BYTES = 8;
const CHECKSUM_BYTES = 4;

const HEADER = 'IHDR';
const PIXELS = 'IDAT';
const END = 'IEND';
const DRAWING = ['PLTE', 'tRNS', PIXELS];

const DEPTHS = [1, 2, 4, 8, 16];
/** How many values a pixel has, for each kind of colours. */
const VALUES: Record<number, number> = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };
/** Each line starts with the number of the filter that makes it smaller. */
const LAST_FILTER = 4;

interface Chunk {
  type: string;
  content: Buffer;
  whole: Buffer;
}

interface Lines {
  count: number;
  bytes: number;
}

export function isPng(file: Buffer): boolean {
  return file.subarray(0, START.length).equals(START);
}

/**
 * The same picture without what is written beside it. Null when it cannot be
 * decoded, or would take more than the room left: the PDF library decodes it
 * where nothing catches a failure, so a damaged one would stop the server.
 */
export async function cleanPng(file: Buffer, room: number): Promise<PrintablePhoto | null> {
  const chunks = chunksOf(file);
  const header = chunks?.[0];
  const lines = header?.type === HEADER ? linesOf(header.content) : null;
  if (!chunks || !lines) return null;
  const weight = lines.count * lines.bytes;
  if (weight > room || !(await canBeDecoded(chunks, lines))) return null;
  const kept = chunks.filter(
    (chunk) => chunk === header || DRAWING.includes(chunk.type) || chunk.type === END,
  );
  return { file: Buffer.concat([START, ...kept.map(({ whole }) => whole)]), weight };
}

/** The parts of the file, up to the last; null when one of them says it goes further. */
function chunksOf(file: Buffer): Chunk[] | null {
  const chunks: Chunk[] = [];
  let at = START.length;
  while (at + HEAD_BYTES <= file.length) {
    const content = at + HEAD_BYTES;
    const type = file.toString('latin1', at + 4, content);
    const checksum = content + file.readUInt32BE(at);
    const end = checksum + CHECKSUM_BYTES;
    if (end > file.length) return null;
    const whole = file.subarray(at, end);
    chunks.push({ type, content: file.subarray(content, checksum), whole });
    if (type === END) return chunks;
    at = end;
  }
  return null;
}

/** Pictures sent in several passes, which only old sites use, are not decoded here. */
function linesOf(header: Buffer): Lines | null {
  if (header.length !== 13) return null;
  const width = header.readUInt32BE(0);
  const count = header.readUInt32BE(4);
  const depth = header.readUInt8(8);
  const values = VALUES[header.readUInt8(9)];
  const isInSeveralPasses = header.readUInt8(12) !== 0;
  if (!width || !count || !values || !DEPTHS.includes(depth) || isInSeveralPasses) return null;
  return { count, bytes: 1 + Math.ceil((width * values * depth) / 8) };
}

async function canBeDecoded(chunks: Chunk[], { count, bytes }: Lines): Promise<boolean> {
  const pixels = chunks.filter(({ type }) => type === PIXELS).map(({ content }) => content);
  const size = count * bytes;
  // Damaged, or larger than it says: a photo that cannot be printed, not a failure.
  const lines = await open(Buffer.concat(pixels), { maxOutputLength: size }).catch(() => null);
  if (lines?.length !== size) return false;
  for (let at = 0; at < size; at += bytes) {
    if (lines.readUInt8(at) > LAST_FILTER) return false;
  }
  return true;
}
