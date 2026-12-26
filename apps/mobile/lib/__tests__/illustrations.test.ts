import { readdirSync, statSync } from 'node:fs';
import path from 'node:path';

import { FILMS, SCENES, SPOTS } from '@/lib/illustrations';

const FOLDER = path.resolve(__dirname, '../../assets/illustrations');
const KILOBYTE = 1024;
/** The heaviest a file may be: `design-system/klasso/assets/ASSETS.md`, paragraph 6. */
const HEAVIEST_SPOT = 60 * KILOBYTE;
const HEAVIEST_SCENE = 90 * KILOBYTE;

const weightOf = (name: string) => statSync(path.join(FOLDER, `${name}.webp`)).size;

describe('The pictures the app carries', () => {
  it('are all in the list, so that none is shipped for nothing', () => {
    const listed = [...Object.keys(SPOTS), ...Object.keys(SCENES)].sort();
    const shipped = readdirSync(FOLDER)
      .map((file) => path.basename(file, '.webp'))
      .sort();

    expect(shipped).toEqual(listed);
  });

  it('stay light: every one of them is downloaded with the app', () => {
    const tooHeavy = [
      ...Object.keys(SPOTS).filter((name) => weightOf(name) > HEAVIEST_SPOT),
      ...Object.keys(SCENES).filter((name) => weightOf(name) > HEAVIEST_SCENE),
    ];

    expect(tooHeavy).toEqual([]);
  });
});

const FILM_FOLDER = path.resolve(__dirname, '../../assets/films');
/** The heaviest a film may be: paragraph 4 of the same brief. */
const HEAVIEST_FILM = 800 * KILOBYTE;

describe('The films the app carries', () => {
  const names = Object.keys(FILMS);

  it('each have their first frame, and nothing else is shipped', () => {
    const expected = names.flatMap((name) => [`${name}.mp4`, `${name}.webp`]).sort();

    expect(readdirSync(FILM_FOLDER).sort()).toEqual(expected);
  });

  it('stay light: every one of them is downloaded with the app', () => {
    const tooHeavy = names.filter(
      (name) => statSync(path.join(FILM_FOLDER, `${name}.mp4`)).size > HEAVIEST_FILM,
    );

    expect(tooHeavy).toEqual([]);
  });
});
