/**
 * The pictures of Klasso, drawn for `design-system/klasso/assets/ASSETS.md`. Each one is shipped
 * at two sizes in `public/illustrations/`: the browser takes the one its screen needs.
 */

/** A small picture on a see-through background, for an empty page. Drawn for light backgrounds only. */
export const SPOT_NAMES = [
  'adresse-verifiee',
  'aucun-devoir',
  'aucun-eleve',
  'aucun-groupe',
  'aucun-import',
  'aucun-message',
  'aucun-rendez-vous',
  'aucune-annonce',
  'aucune-facture',
  'aucune-note',
  'cantine-service',
  'ecole-prete',
  'entree-portail',
  'journal-en-attente',
  'lien-expire',
  'menu-a-venir',
  'page-introuvable',
  'premiere-ecole',
  'premiere-journee',
  'rien-a-traiter',
  'semaine-vide',
  'tout-est-lu',
  'tout-est-regle',
  'transport-arret',
] as const;

export type SpotName = (typeof SPOT_NAMES)[number];

const PORTRAIT = { width: 1280, height: 1600 } as const;
const BANNER = { width: 1600, height: 905 } as const;
const LANDSCAPE = { width: 1600, height: 1063 } as const;
const ROOM = { width: 1600, height: 1195 } as const;

/** A full picture with its own background, and the size of its larger file. */
export const SCENES = {
  'accueil-factures': PORTRAIT,
  'accueil-journee': PORTRAIT,
  'accueil-messages': PORTRAIT,
  'activite-art': BANNER,
  'activite-musique': BANNER,
  'activite-sortie': BANNER,
  'activite-sport': BANNER,
  'appel-matin': ROOM,
  'cour-mixte': ROOM,
  /** The whole school without its front wall, on a see-through background: wide, then upright. */
  'ecole-coupe': BANNER,
  'ecole-coupe-haut': PORTRAIT,
  'entree-portail-haut': PORTRAIT,
  'jardin-enfants': ROOM,
  'scene-classe': LANDSCAPE,
  'scene-direction': LANDSCAPE,
  'scene-famille': LANDSCAPE,
  'soir-parents': ROOM,
} as const;

export type SceneName = keyof typeof SCENES;
export type IllustrationName = SpotName | SceneName;

/** Widths, in pixels, of the two files of a small picture. */
export const SPOT_WIDTHS = [320, 640] as const;
/** Widths, in pixels, of the two files of a full picture. */
export const SCENE_WIDTHS = [800, 1600] as const;

const FOLDER = '/illustrations';

export function isScene(name: IllustrationName): name is SceneName {
  return name in SCENES;
}

export interface IllustrationFiles {
  /** The smaller file, for a browser that does not choose. */
  src: string;
  /** Both files, with their widths: the browser chooses. */
  srcSet: string;
  /** Width over height. */
  ratio: number;
}

export function illustrationFiles(name: IllustrationName): IllustrationFiles {
  const widths = isScene(name) ? SCENE_WIDTHS : SPOT_WIDTHS;
  const address = (width: number) => `${FOLDER}/${name}-${width}.webp`;
  return {
    src: address(widths[0]),
    srcSet: widths.map((width) => `${address(width)} ${width}w`).join(', '),
    ratio: isScene(name) ? SCENES[name].width / SCENES[name].height : 1,
  };
}

/**
 * A short silent film that starts from a picture, with the size of its frames. Its first frame
 * is shipped beside it: the page shows it until the film plays, and in place of the film for
 * somebody who asked their device for less movement.
 */
export const FILMS = {
  'scene-famille': { width: 1112, height: 834 },
} as const;

export type FilmName = keyof typeof FILMS;

const FILM_FOLDER = `${FOLDER}/films`;

export interface FilmFiles {
  video: string;
  /** The first frame of the film. */
  poster: string;
  width: number;
  height: number;
}

export function filmFiles(name: FilmName): FilmFiles {
  return {
    video: `${FILM_FOLDER}/${name}.mp4`,
    poster: `${FILM_FOLDER}/${name}.webp`,
    ...FILMS[name],
  };
}
