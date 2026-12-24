/**
 * Draws the pictures of the Klasso app, until a designer gives others: the open book of the site
 * (apps/web/app/icon.svg), white on coral. Nothing but Node is needed to run it again:
 *   node scripts/generate-placeholder-icons.mjs
 *
 * lib/__tests__/app-pictures.test.ts checks that each picture has the size and the kind that the
 * stores, the phones and the browsers ask for.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';

/** The two ends of the coral of the site's icon, from the top left corner to the bottom right. */
const CORAL = [
  [0xf2, 0x68, 0x3f],
  [0xdf, 0x4f, 0x2a],
];
const WHITE = [0xff, 0xff, 0xff];

/** The site's icon: a tile of 32 with corners of 7, and a book whose grid of 24 is drawn at 0.9. */
const ROUND_CORNER = 7 / 32;
const USUAL_BOOK = (24 * 0.9) / 32;

/**
 * Each picture: its place, its size, the share of its width taken by the grid of the book, and its
 * tile. No tile leaves the book alone: Android puts it on the colour that app.json gives.
 *
 * The book of the adaptive icon stays within the circle that no phone cuts (66 of 108), and that
 * of the "maskable" icon within the one of the browsers (80%).
 */
const PICTURES = [
  { file: 'assets/icon.png', size: 1024, book: USUAL_BOOK, corner: 0 },
  { file: 'assets/adaptive-icon.png', size: 1024, book: 0.5 },
  { file: 'assets/splash.png', size: 512, book: USUAL_BOOK, corner: ROUND_CORNER },
  { file: 'assets/notification-icon.png', size: 96, book: 0.95 },
  { file: 'assets/favicon.png', size: 48, book: USUAL_BOOK, corner: ROUND_CORNER },
  { file: 'public/apple-touch-icon.png', size: 180, book: USUAL_BOOK, corner: 0 },
  { file: 'public/icons/icon-192.png', size: 192, book: USUAL_BOOK, corner: ROUND_CORNER },
  { file: 'public/icons/icon-512.png', size: 512, book: USUAL_BOOK, corner: ROUND_CORNER },
  { file: 'public/icons/icon-maskable-512.png', size: 512, book: 0.6, corner: 0 },
];

// ── The book ──────────────────────────────────────────────────────────────

const GRID = 24;
const HALF_STROKE = 2.4 / 2;
const ARC_STEPS = 12;

/** A quarter of a circle, from one angle to another, in degrees (90 is down). */
function arc(x, y, radius, from, to) {
  return Array.from({ length: ARC_STEPS + 1 }, (_, step) => {
    const angle = ((from + ((to - from) * step) / ARC_STEPS) * Math.PI) / 180;
    return [x + radius * Math.cos(angle), y + radius * Math.sin(angle)];
  });
}

/** The strokes of lucide "book-open" (ISC license), on its grid of 24. */
const STROKES = [
  [
    [12, 7],
    [12, 21],
  ],
  [
    ...arc(3, 17, 1, 90, 180),
    ...arc(3, 4, 1, 180, 270),
    ...arc(8, 7, 4, 270, 360),
    ...arc(16, 7, 4, 180, 270),
    ...arc(21, 4, 1, 270, 360),
    ...arc(21, 17, 1, 0, 90),
    ...arc(15, 21, 3, 270, 180),
    ...arc(9, 21, 3, 360, 270),
    [3, 18],
  ],
];
const SEGMENTS = STROKES.flatMap((points) =>
  points.slice(1).map((end, index) => [points[index], end]),
);

function distanceToSegment(x, y, [[ax, ay], [bx, by]]) {
  const dx = bx - ax;
  const dy = by - ay;
  const length2 = dx * dx + dy * dy || 1;
  const along = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / length2));
  return Math.hypot(x - ax - along * dx, y - ay - along * dy);
}

/** How far a point of the grid is inside the strokes of the book; below zero outside. */
function depthInBook(x, y) {
  if (Math.max(Math.abs(x - GRID / 2), Math.abs(y - GRID / 2)) > GRID / 2) return -HALF_STROKE;
  let nearest = Infinity;
  for (const segment of SEGMENTS) nearest = Math.min(nearest, distanceToSegment(x, y, segment));
  return HALF_STROKE - nearest;
}

/** How far a point is inside a square tile with round corners; below zero outside. */
function depthInTile(x, y, size, radius) {
  const outX = Math.abs(x - size / 2) - (size / 2 - radius);
  const outY = Math.abs(y - size / 2) - (size / 2 - radius);
  const corner = Math.hypot(Math.max(outX, 0), Math.max(outY, 0));
  return radius - corner - Math.min(Math.max(outX, outY), 0);
}

// ── The pixels ────────────────────────────────────────────────────────────

/** The part of a pixel that is covered, from its depth in pixels: this smooths the edges. */
const covered = (depth) => Math.max(0, Math.min(1, depth + 0.5));

const mix = (from, to, share) =>
  from.map((value, index) => Math.round(value + (to[index] - value) * share));

/** The colour and the opacity of the middle of a pixel. */
function pixelOf({ size, book, corner }, column, row) {
  const x = column + 0.5;
  const y = row + 0.5;
  const scale = (size * book) / GRID;
  const toGrid = (value) => (value - size / 2) / scale + GRID / 2;
  const white = covered(depthInBook(toGrid(x), toGrid(y)) * scale);
  if (corner === undefined) return { colour: WHITE, opacity: white };

  const coral = mix(CORAL[0], CORAL[1], (x + y) / (2 * size));
  const opacity = corner === 0 ? 1 : covered(depthInTile(x, y, size, corner * size));
  return { colour: mix(coral, WHITE, white), opacity };
}

// ── The file ──────────────────────────────────────────────────────────────

const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const COLOUR = 2;
const COLOUR_WITH_ALPHA = 6;
/** Writes each pixel as its difference with the one before: a gradient then takes little room. */
const DIFFERENCE_FILTER = 1;

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(bytes) {
  let c = 0xffffffff;
  for (const byte of bytes) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const sum = Buffer.alloc(4);
  sum.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, sum]);
}

function rowOf(picture, row, channels) {
  const values = Array.from({ length: picture.size }, (_, column) => {
    const { colour, opacity } = pixelOf(picture, column, row);
    return channels === 4 ? [...colour, Math.round(opacity * 255)] : colour;
  }).flat();
  const differences = values.map(
    (value, index) => (value - (values[index - channels] ?? 0)) & 0xff,
  );
  return Buffer.from([DIFFERENCE_FILTER, ...differences]);
}

/** A picture whose tile fills it has no transparency at all: the App Store refuses the icon else. */
function png(picture) {
  const isOpaque = picture.corner === 0;
  const header = Buffer.alloc(13);
  header.writeUInt32BE(picture.size, 0);
  header.writeUInt32BE(picture.size, 4);
  header[8] = 8; // bits for each value
  header[9] = isOpaque ? COLOUR : COLOUR_WITH_ALPHA;
  const rows = Array.from({ length: picture.size }, (_, row) =>
    rowOf(picture, row, isOpaque ? 3 : 4),
  );
  return Buffer.concat([
    PNG_SIGNATURE,
    chunk('IHDR', header),
    chunk('IDAT', zlib.deflateSync(Buffer.concat(rows), { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const app = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
for (const picture of PICTURES) {
  const file = path.join(app, picture.file);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, png(picture));
  console.log(`${picture.file} ${picture.size}×${picture.size}`);
}
