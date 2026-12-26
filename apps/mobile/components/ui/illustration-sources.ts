/**
 * The pictures of the app, by name. Written by scripts/write-illustration-sources.mjs: do not
 * edit by hand. Each `require` is written out in full, which is how Metro finds a picture.
 */
import type { ImageSourcePropType } from 'react-native';

export const ILLUSTRATION_SOURCES = {
  'accueil-factures': require('../../assets/illustrations/accueil-factures.webp'),
  'accueil-journee': require('../../assets/illustrations/accueil-journee.webp'),
  'accueil-messages': require('../../assets/illustrations/accueil-messages.webp'),
  'activite-art': require('../../assets/illustrations/activite-art.webp'),
  'activite-musique': require('../../assets/illustrations/activite-musique.webp'),
  'activite-sortie': require('../../assets/illustrations/activite-sortie.webp'),
  'activite-sport': require('../../assets/illustrations/activite-sport.webp'),
  'adresse-verifiee': require('../../assets/illustrations/adresse-verifiee.webp'),
  'aucun-devoir': require('../../assets/illustrations/aucun-devoir.webp'),
  'aucun-eleve': require('../../assets/illustrations/aucun-eleve.webp'),
  'aucun-groupe': require('../../assets/illustrations/aucun-groupe.webp'),
  'aucun-import': require('../../assets/illustrations/aucun-import.webp'),
  'aucun-message': require('../../assets/illustrations/aucun-message.webp'),
  'aucun-rendez-vous': require('../../assets/illustrations/aucun-rendez-vous.webp'),
  'aucune-annonce': require('../../assets/illustrations/aucune-annonce.webp'),
  'aucune-facture': require('../../assets/illustrations/aucune-facture.webp'),
  'aucune-note': require('../../assets/illustrations/aucune-note.webp'),
  'cantine-service': require('../../assets/illustrations/cantine-service.webp'),
  'ecole-prete': require('../../assets/illustrations/ecole-prete.webp'),
  'entree-portail': require('../../assets/illustrations/entree-portail.webp'),
  'journal-en-attente': require('../../assets/illustrations/journal-en-attente.webp'),
  'lien-expire': require('../../assets/illustrations/lien-expire.webp'),
  'menu-a-venir': require('../../assets/illustrations/menu-a-venir.webp'),
  'page-introuvable': require('../../assets/illustrations/page-introuvable.webp'),
  'premiere-ecole': require('../../assets/illustrations/premiere-ecole.webp'),
  'premiere-journee': require('../../assets/illustrations/premiere-journee.webp'),
  'rien-a-traiter': require('../../assets/illustrations/rien-a-traiter.webp'),
  'semaine-vide': require('../../assets/illustrations/semaine-vide.webp'),
  'tout-est-lu': require('../../assets/illustrations/tout-est-lu.webp'),
  'tout-est-regle': require('../../assets/illustrations/tout-est-regle.webp'),
  'transport-arret': require('../../assets/illustrations/transport-arret.webp'),
} as const satisfies Record<string, ImageSourcePropType>;

export type IllustrationName = keyof typeof ILLUSTRATION_SOURCES;
