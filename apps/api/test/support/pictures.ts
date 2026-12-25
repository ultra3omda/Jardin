import { deflateSync } from 'node:zlib';

/** Pictures of a few pixels, whole, damaged or forged, to try what the server does with photos. */
export const JPEG = Buffer.from(
  '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDABsSFBcUERsXFhceHBsgKEIrKCUlKFE6PTBCYFVlZF9VXVtqeJmBanGQc1tdhbWG' +
    'kJ6jq62rZ4C8ybqmx5moq6T/2wBDARweHigjKE4rK06kbl1upKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSk' +
    'pKSkpKSkpKSkpKSkpKT/wAARCAAQAAgDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAP/xAAUEAEAAAAAAAAAAAAA' +
    'AAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAABAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCQAik//9k=',
  'base64',
);

export const PROGRESSIVE_JPEG = Buffer.from(
  '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDABsSFBcUERsXFhceHBsgKEIrKCUlKFE6PTBCYFVlZF9VXVtqeJmBanGQc1tdhbWG' +
    'kJ6jq62rZ4C8ybqmx5moq6T/2wBDARweHigjKE4rK06kbl1upKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSk' +
    'pKSkpKSkpKSkpKSkpKT/wgARCAAQAAgDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAL/xAAVAQEBAAAAAAAAAAAA' +
    'AAAAAAADBP/aAAwDAQACEAMQAAABgDT/AP/EABQQAQAAAAAAAAAAAAAAAAAAABD/2gAIAQEAAQUCP//EABQRAQAAAAAAAAAA' +
    'AAAAAAAAAAD/2gAIAQMBAT8Bf//EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQIBAT8Bf//EABQQAQAAAAAAAAAAAAAAAAAA' +
    'ABD/2gAIAQEABj8CP//EABQQAQAAAAAAAAAAAAAAAAAAABD/2gAIAQEAAT8hP//aAAwDAQACAAMAAAAQ+//EABQRAQAAAAAA' +
    'AAAAAAAAAAAAAAD/2gAIAQMBAT8Qf//EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQIBAT8Qf//EABQQAQAAAAAAAAAAAAAA' +
    'AAAAABD/2gAIAQEAAT8QP//Z',
  'base64',
);

export const WEBP = Buffer.from(
  'UklGRjoAAABXRUJQVlA4IC4AAADQAQCdASoIABAAAUAmJaACdLoB+AADsAD+6Di/+YJX5Bu1D/7B384D84D+igAA',
  'base64',
);

/** The same picture with more beside it, as cameras write. */
export function jpegWith(...segments: Buffer[]): Buffer {
  return Buffer.concat([JPEG.subarray(0, 2), ...segments, JPEG.subarray(2)]);
}

export function jpegSegment(marker: number, content: Buffer): Buffer {
  const head = Buffer.from([0xff, marker, 0, 0]);
  head.writeUInt16BE(content.length + 2, 2);
  return Buffer.concat([head, content]);
}

export interface CameraNote {
  tag: number;
  type: number;
  /** How many values are announced, whatever the note holds. */
  count: number;
  value: Buffer;
}

export function cameraNotes(...notes: CameraNote[]): Buffer {
  const directory = notes.map(({ tag, type, count, value }) => {
    const entry = Buffer.alloc(12);
    entry.writeUInt16BE(tag, 0);
    entry.writeUInt16BE(type, 2);
    entry.writeUInt32BE(count, 4);
    value.copy(entry, 8, 0, 4);
    return entry;
  });
  const start = Buffer.from('Exif\0\0MM\0\x2a\0\0\0\x08\0\0', 'latin1');
  start.writeUInt16BE(notes.length, start.length - 2);
  return jpegSegment(0xe1, Buffer.concat([start, ...directory, Buffer.alloc(4)]));
}

export const heldSideways = (orientation: number): CameraNote => ({
  tag: 0x0112,
  type: 3,
  count: 1,
  value: Buffer.from([0, orientation, 0, 0]),
});

/** `announced` lets a forged picture lie about the length of one of its parts. */
export function pngChunk(type: string, content: Buffer, announced = content.length): Buffer {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(announced, 0);
  head.write(type, 4, 'latin1');
  return Buffer.concat([head, content, Buffer.alloc(4)]);
}

export function pngHeader({ width = 2, height = 2, interlaced = false } = {}): Buffer {
  const content = Buffer.alloc(13);
  content.writeUInt32BE(width, 0);
  content.writeUInt32BE(height, 4);
  content.set([8, 6, 0, 0, interlaced ? 1 : 0], 8);
  return pngChunk('IHDR', content);
}

/** Two lines of two see-through pixels, each line after the number of its filter. */
export const pngPixels = (filter = 0): Buffer =>
  pngChunk(
    'IDAT',
    deflateSync(Buffer.alloc(18, Buffer.from([filter, 9, 9, 9, 128, 9, 9, 9, 128]))),
  );

export const pngOf = (...chunks: Buffer[]): Buffer =>
  Buffer.concat([Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'), ...chunks]);

export const PNG_END = pngChunk('IEND', Buffer.alloc(0));

export const PNG = pngOf(pngHeader(), pngPixels(), PNG_END);
