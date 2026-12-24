/** Outside the lessons of the primary school: clubs, outings, and what the team notices. */
import type { DemoSchool } from '../demo-school';
import { mergeRows, type SchoolRows } from '../school-rows';
import { activityRows, type ActivityPlan } from '../shared/activities';
import { journalRows } from '../shared/journal';
import { observationRows, type ObservationPlan } from '../shared/observations';

/** From Monday to Saturday, a word on the day for the two children of the demo parent. */
const DAYS_TOLD: Record<string, string[]> = {
  cpa: [
    'Lecture du son « ou », puis jeux de balle dans la cour.',
    'Écriture de la lettre ب et comptine en français.',
    'Additions avec des bûchettes.',
    'Les cinq sens : deviner des épices les yeux fermés.',
    'Chorale : deux couplets appris par cœur.',
    'Dessin libre et rangement de la classe.',
  ],
  ce2a: [
    'Problèmes à deux étapes, travail en équipe.',
    'Lecture suivie et recherche dans le dictionnaire.',
    'Les régions de la Tunisie sur une grande carte.',
    'Anglais : se présenter à son voisin.',
    'Multiplications et jeu de l’oie des tables.',
    'Exposé sur les oliviers.',
  ],
};

const ACTIVITIES: ActivityPlan[] = [
  {
    key: 'museum',
    name: 'Visite du musée du Bardo',
    description: 'Départ en car à 8 h 30. Prévoir un pique-nique et de quoi dessiner.',
    category: 'OUTING',
    on: -3,
    at: '09:00',
    minutes: 180,
    location: 'Musée du Bardo',
    classKey: 'ce2a',
    responsible: 'prof.fr',
    report: {
      title: 'Les mosaïques du Bardo',
      summary:
        'La classe a cherché dix animaux cachés dans les mosaïques et chacun en a dessiné un. De retour à l’école, les élèves ont commencé leur propre mosaïque en papier : elle sera exposée dans le hall.',
    },
  },
  {
    key: 'chess',
    name: 'Club d’échecs',
    description: 'Les règles de base et une partie à deux.',
    category: 'OTHER',
    on: -1,
    at: '15:30',
    minutes: 60,
    location: 'Salle 2',
    classKey: 'ce1b',
    responsible: 'prof.math',
  },
  {
    key: 'choir',
    name: 'Chorale',
    description: 'Répétition de la fête de l’école.',
    category: 'MUSIC',
    on: 0,
    at: '15:30',
    minutes: 45,
    location: 'Salle 1',
    classKey: 'cpa',
    responsible: 'prof',
  },
  {
    key: 'football',
    name: 'Tournoi de mini-foot',
    description: 'Des équipes mixtes de cinq, tout le monde joue.',
    category: 'SPORT',
    on: 2,
    at: '15:30',
    minutes: 60,
    location: 'Cour',
    classKey: 'ce1b',
    responsible: 'prof.sci',
  },
  {
    key: 'calligraphy',
    name: 'Atelier de calligraphie arabe',
    description: 'Écrire son prénom au calame, sur une feuille à encadrer.',
    category: 'ART',
    on: 4,
    at: '15:30',
    minutes: 60,
    location: 'Salle 3',
    classKey: 'ce2a',
    responsible: 'prof.ar',
  },
];

const OBSERVATIONS: ObservationPlan[] = [
  {
    key: 'reading',
    pupils: ['Lina Ben Ali'],
    category: 'LANGAGE',
    title: 'Elle lit ses premières phrases',
    content: 'Lina a lu une phrase entière devant la classe, sans s’arrêter sur le son « ou ».',
    daysAgo: 1,
    author: 'prof',
  },
  {
    key: 'helping',
    pupils: ['Lina Ben Ali'],
    category: 'SOCIAL',
    title: 'Elle aide ses camarades',
    content: 'Elle a expliqué la consigne à sa voisine avant de commencer son propre travail.',
    daysAgo: 4,
    author: 'prof',
  },
  {
    key: 'numbers',
    pupils: ['Lina Ben Ali', 'Yacine Mansour', 'Adam Hadj'],
    category: 'COGNITIF',
    title: 'À l’aise avec les additions',
    content: 'Les additions jusqu’à 20 sont justes, et la méthode est bien expliquée.',
    daysAgo: 7,
    author: 'prof.math',
  },
  {
    key: 'storyteller',
    pupils: ['Karim Ben Ali'],
    category: 'ARTISTIQUE',
    title: 'Un dessin plein de détails',
    content: 'Karim a dessiné la mosaïque des poissons du Bardo : on reconnaît chaque espèce.',
    daysAgo: 2,
    author: 'prof.fr',
  },
  {
    key: 'method',
    pupils: ['Karim Ben Ali'],
    category: 'AUTONOMIE',
    title: 'Le cahier à mieux tenir',
    content:
      'Karim comprend vite, mais oublie souvent de noter les devoirs. Un coup d’œil au cahier chaque soir l’aiderait.',
    daysAgo: 6,
    author: 'prof.fr',
  },
  {
    key: 'focus',
    pupils: ['Walid Riahi'],
    category: 'AUTRE',
    title: 'Une attention à soutenir',
    content: 'Décroche après vingt minutes. En parler ensemble avant de voir les parents.',
    daysAgo: 3,
    author: 'prof.fr',
    isInternal: true,
  },
];

/** The team of a primary school keeps no journal, but the phone app shows it to the family. */
export function primaryLifeRows(school: DemoSchool): SchoolRows {
  return mergeRows(
    journalRows(school, { pupils: school.children, activities: DAYS_TOLD, hasNap: false }),
    activityRows(school, ACTIVITIES),
    observationRows(school, OBSERVATIONS),
  );
}
