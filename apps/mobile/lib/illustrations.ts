import type { ImageSourcePropType } from 'react-native';

/**
 * The pictures of Klasso the app carries, drawn for `design-system/klasso/assets/ASSETS.md`.
 * A small one stands above the title of an empty screen; it is drawn for light backgrounds only.
 */
export const SPOTS = {
  'aucun-message': require('../assets/illustrations/aucun-message.webp'),
  'tout-est-lu': require('../assets/illustrations/tout-est-lu.webp'),
  'aucune-annonce': require('../assets/illustrations/aucune-annonce.webp'),
  'aucun-eleve': require('../assets/illustrations/aucun-eleve.webp'),
  'aucun-groupe': require('../assets/illustrations/aucun-groupe.webp'),
  'journal-en-attente': require('../assets/illustrations/journal-en-attente.webp'),
  'premiere-journee': require('../assets/illustrations/premiere-journee.webp'),
  'aucune-note': require('../assets/illustrations/aucune-note.webp'),
  'aucun-devoir': require('../assets/illustrations/aucun-devoir.webp'),
  'semaine-vide': require('../assets/illustrations/semaine-vide.webp'),
  'aucun-rendez-vous': require('../assets/illustrations/aucun-rendez-vous.webp'),
  'menu-a-venir': require('../assets/illustrations/menu-a-venir.webp'),
  'cantine-service': require('../assets/illustrations/cantine-service.webp'),
  'transport-arret': require('../assets/illustrations/transport-arret.webp'),
  'aucune-facture': require('../assets/illustrations/aucune-facture.webp'),
  'aucun-import': require('../assets/illustrations/aucun-import.webp'),
  'premiere-ecole': require('../assets/illustrations/premiere-ecole.webp'),
} as const satisfies Record<string, ImageSourcePropType>;

export type SpotName = keyof typeof SPOTS;

/** A full picture, with its own background. */
export const SCENES = {
  'activite-art': require('../assets/illustrations/activite-art.webp'),
  'activite-musique': require('../assets/illustrations/activite-musique.webp'),
  'activite-sport': require('../assets/illustrations/activite-sport.webp'),
  'activite-sortie': require('../assets/illustrations/activite-sortie.webp'),
} as const satisfies Record<string, ImageSourcePropType>;

export type SceneName = keyof typeof SCENES;
