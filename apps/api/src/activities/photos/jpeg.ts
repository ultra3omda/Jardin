const START = Buffer.from([0xff, 0xd8]);
const END = Buffer.from([0xff, 0xd9]);

const MARKER = 0xff;
const END_OF_PICTURE = 0xd9;
const PIXELS = 0xda;
const FRAMES = [0xc0, 0xc1, 0xc2];
const CAMERA_NOTES = 0xe1;
const COMMENT = 0xfe;

const HEAD_BYTES = 4;
const QUANTIZATION_TABLE_BYTES = 65;

/** What draws a picture, and whether each part is as long as what it says it holds. */
const DRAWING: Partial<Record<number, (segment: Buffer) => boolean>> = {
  ...Object.fromEntries(FRAMES.map((marker) => [marker, isFrame])),
  0xc4: () => true,
  0xdb: ({ length }) => (length - HEAD_BYTES) % QUANTIZATION_TABLE_BYTES === 0,
  0xdd: ({ length }) => length === 6,
  [PIXELS]: (segment) => segment.length === 8 + 2 * (segment[4] ?? 0),
};

/** A PDF holds pictures of 8 bits, grey, in three colours or in four inks. */
function isFrame(segment: Buffer): boolean {
  const colours = segment[9] ?? 0;
  return (
    [1, 3, 4].includes(colours) &&
    segment.length === 10 + 3 * colours &&
    segment[4] === 8 &&
    segment.readUInt16BE(5) > 0 &&
    segment.readUInt16BE(7) > 0
  );
}

export function isJpeg(file: Buffer): boolean {
  return file.subarray(0, START.length).equals(START);
}

/**
 * The same picture with nothing beside it but which way up it was taken: camera
 * notes tell where a child was, and forged ones take all the memory of the
 * reader. Null when the file is damaged, or is not what it says.
 */
export function cleanJpeg(file: Buffer): Buffer | null {
  const kept: Buffer[] = [];
  let orientation = UPRIGHT;
  let at = START.length;
  while (file[at] === MARKER) {
    const marker = file[at + 1] ?? 0;
    if (marker === END_OF_PICTURE) {
      const parts = kept.map((part) => part[1] ?? 0);
      const isWhole = parts.includes(PIXELS) && FRAMES.some((frame) => parts.includes(frame));
      return isWhole ? Buffer.concat([START, notesOf(orientation), ...kept, END]) : null;
    }
    const segment = segmentAt(file, at);
    const isAsLongAsItSays = DRAWING[marker];
    if (!segment || !(isAsLongAsItSays?.(segment) ?? isBeside(marker))) return null;
    const end = at + segment.length;
    const next = marker === PIXELS ? endOfPixels(file, end) : end;
    if (marker in DRAWING) kept.push(file.subarray(at, next));
    if (marker === CAMERA_NOTES) orientation = orientationIn(segment) ?? orientation;
    at = next;
  }
  return null;
}

function isBeside(marker: number): boolean {
  return (marker >= 0xe0 && marker <= 0xef) || marker === COMMENT;
}

function segmentAt(file: Buffer, at: number): Buffer | null {
  if (at + HEAD_BYTES > file.length) return null;
  const length = file.readUInt16BE(at + 2);
  const end = at + 2 + length;
  return length < 2 || end > file.length ? null : file.subarray(at, end);
}

/** Among the pixels, the byte of the markers is followed by 0 or by the number of a restart. */
function endOfPixels(file: Buffer, from: number): number {
  let at = file.indexOf(MARKER, from);
  while (at !== -1 && isPixels(file[at + 1])) at = file.indexOf(MARKER, at + 1);
  return at === -1 ? file.length : at;
}

function isPixels(next: number | undefined): boolean {
  return next === 0 || (next !== undefined && next >= 0xd0 && next <= 0xd7);
}

const NOTES_START = 'Exif\0\0';
const ORIENTATION = 0x0112;
const UPRIGHT = 1;
const LAST_ORIENTATION = 8;
const NOTE_BYTES = 12;

/** Which way up the camera was held, from 1 to 8, or null when it does not say. */
function orientationIn(segment: Buffer): number | null {
  const notes = segment.subarray(HEAD_BYTES + NOTES_START.length);
  if (segment.toString('latin1', HEAD_BYTES, HEAD_BYTES + NOTES_START.length) !== NOTES_START) {
    return null;
  }
  const isLittleEndian = notes.toString('latin1', 0, 2) === 'II';
  const read = (at: number, bytes: number): number => {
    if (at + bytes > notes.length) return 0;
    return isLittleEndian ? notes.readUIntLE(at, bytes) : notes.readUIntBE(at, bytes);
  };
  const directory = read(4, 4);
  const first = directory + 2;
  for (let at = first; at < first + NOTE_BYTES * read(directory, 2); at += NOTE_BYTES) {
    if (read(at, 2) !== ORIENTATION) continue;
    const orientation = read(at + 8, 2);
    return orientation >= UPRIGHT && orientation <= LAST_ORIENTATION ? orientation : null;
  }
  return null;
}

/** The only camera note a printed picture needs, in the shortest form that holds it. */
function notesOf(orientation: number): Buffer {
  if (orientation === UPRIGHT) return Buffer.alloc(0);
  const head = Buffer.from([MARKER, CAMERA_NOTES, 0, 34]);
  const directory = [0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, orientation, 0, 0, 0, 0, 0, 0];
  return Buffer.concat([
    head,
    Buffer.from(`${NOTES_START}MM\0\x2a\0\0\0\x08`, 'latin1'),
    Buffer.from(directory),
  ]);
}
