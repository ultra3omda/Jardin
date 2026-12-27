import { existsSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  filmFiles,
  FILMS,
  illustrationFiles,
  isScene,
  SCENES,
  SCENE_WIDTHS,
  SPOT_NAMES,
  SPOT_WIDTHS,
  type FilmName,
  type IllustrationName,
} from '@/lib/illustrations/catalogue';

const FOLDER = path.resolve(__dirname, '../../../public/illustrations');
const KILOBYTE = 1024;
/** The heaviest a file may be, by width: `design-system/klasso/assets/ASSETS.md`, paragraph 6. */
const HEAVIEST: Record<number, number> = { 320: 25, 640: 60, 800: 90, 1600: 360 };

/**
 * The school that opens the public site on a phone, drawn full of small rooms: at the weight of
 * the others, its faces are smudged. It is the only picture that a phone reads at once.
 */
const FULL_OF_ROOMS = 'ecole-coupe-haut-800.webp';
const HEAVIEST_FULL_OF_ROOMS = 160;

const heaviest = (file: string, width: number) =>
  (file === FULL_OF_ROOMS ? HEAVIEST_FULL_OF_ROOMS : HEAVIEST[width]) * KILOBYTE;

const ALL: IllustrationName[] = [...SPOT_NAMES, ...(Object.keys(SCENES) as IllustrationName[])];

function filesOf(name: IllustrationName): { file: string; width: number }[] {
  const widths = isScene(name) ? SCENE_WIDTHS : SPOT_WIDTHS;
  return widths.map((width) => ({ file: `${name}-${width}.webp`, width }));
}

describe('The pictures of Klasso', () => {
  it('are all shipped at their two sizes', () => {
    const missing = ALL.flatMap(filesOf)
      .map(({ file }) => file)
      .filter((file) => !existsSync(path.join(FOLDER, file)));

    expect(missing).toEqual([]);
  });

  it('are light enough for a phone on a slow line', () => {
    const tooHeavy = ALL.flatMap(filesOf).filter(
      ({ file, width }) => statSync(path.join(FOLDER, file)).size > heaviest(file, width),
    );

    expect(tooHeavy).toEqual([]);
  });

  it('leave no file that no page can show', () => {
    const known = new Set(ALL.flatMap(filesOf).map(({ file }) => file));
    const unknown = readdirSync(FOLDER).filter(
      (file) => file.endsWith('.webp') && !known.has(file),
    );

    expect(unknown).toEqual([]);
  });

  it('offer the browser both sizes of a small picture, and its square shape', () => {
    expect(illustrationFiles('aucun-message')).toEqual({
      src: '/illustrations/aucun-message-320.webp',
      srcSet:
        '/illustrations/aucun-message-320.webp 320w, /illustrations/aucun-message-640.webp 640w',
      ratio: 1,
    });
  });

  it('give a full picture its own shape, so that the page does not jump when it arrives', () => {
    const { src, ratio } = illustrationFiles('scene-classe');

    expect(src).toBe('/illustrations/scene-classe-800.webp');
    expect(ratio).toBeCloseTo(1600 / 1063);
  });
});

/** The heaviest a film may be: paragraph 4 of the same brief. */
const HEAVIEST_FILM = 800 * KILOBYTE;
const PUBLIC = path.resolve(FOLDER, '..');

describe('The films of Klasso', () => {
  const films = Object.keys(FILMS) as FilmName[];

  it('are shipped with their first frame, which the page shows before they play', () => {
    const missing = films
      .flatMap((name) => [filmFiles(name).video, filmFiles(name).poster])
      .filter((address) => !existsSync(path.join(PUBLIC, address)));

    expect(missing).toEqual([]);
  });

  it('are light enough to start on a phone', () => {
    const tooHeavy = films.filter(
      (name) => statSync(path.join(PUBLIC, filmFiles(name).video)).size > HEAVIEST_FILM,
    );

    expect(tooHeavy).toEqual([]);
  });

  it('leave no file that no page can play', () => {
    const known = new Set(films.flatMap((name) => [`${name}.mp4`, `${name}.webp`]));

    expect(readdirSync(path.join(FOLDER, 'films')).filter((file) => !known.has(file))).toEqual([]);
  });
});
