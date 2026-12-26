/**
 * The pictures of `public/illustrations`, each there at two sizes (`name.webp`, `name@2x.webp`).
 * Written from the folder; `__tests__/illustration.test.tsx` fails when the two differ.
 */
export const ILLUSTRATION_NAMES = [
  'accueil-factures',
  'accueil-journee',
  'accueil-messages',
  'activite-art',
  'activite-musique',
  'activite-sortie',
  'activite-sport',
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
  'entree-portail-haut',
  'journal-en-attente',
  'lien-expire',
  'menu-a-venir',
  'page-introuvable',
  'premiere-ecole',
  'premiere-journee',
  'rien-a-traiter',
  'scene-classe',
  'scene-direction',
  'scene-famille',
  'semaine-vide',
  'tout-est-lu',
  'tout-est-regle',
  'transport-arret',
] as const;

export type IllustrationName = (typeof ILLUSTRATION_NAMES)[number];
