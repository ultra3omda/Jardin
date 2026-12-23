/** The days of the kindergarten: the journal, the activities, what the children learn. */
import type { DemoSchool } from '../demo-school';
import { mergeRows, type SchoolRows } from '../school-rows';
import { activityRows, type ActivityPlan } from '../shared/activities';
import { journalRows } from '../shared/journal';
import { observationRows, type ObservationPlan } from '../shared/observations';

/** From Monday to Saturday, the workshop of the timetable as told to the family. */
const WORKSHOPS_TOLD: Record<string, string[]> = {
  ps: [
    'Peinture au doigt : de grands poissons bleus.',
    'Pâte à modeler : des serpents, des escargots et un gâteau.',
    'Chants et rondes, avec les petites percussions.',
    'Jardinage : les lentilles ont levé, on les a arrosées.',
    'Collage de feuilles ramassées dans la cour.',
    'Lecture du « Petit poisson curieux », puis dessin libre.',
  ],
  gs: [
    'Premiers mots en arabe : باب، بيت، بنت.',
    'Peinture : la mer et les barques des pêcheurs.',
    'Jeux de nombres : compter jusqu’à dix avec des pois chiches.',
    'Musique : reconnaître la darbouka et le tambourin.',
    'Petite expérience : ce qui flotte et ce qui coule.',
    'Cuisine : une salade de fruits préparée ensemble.',
  ],
};

const ACTIVITIES: ActivityPlan[] = [
  {
    key: 'farm',
    name: 'Visite de la ferme pédagogique',
    description: 'Sortie en car. Prévoir des chaussures fermées, une casquette et une gourde.',
    category: 'OUTING',
    on: -4,
    at: '09:00',
    minutes: 180,
    location: 'Ferme pédagogique, Mornag',
    classKey: 'ps',
    responsible: 'anim',
    report: {
      title: 'Une matinée à la ferme',
      summary:
        'Les enfants ont donné à manger aux chèvres, ramassé les œufs et goûté du pain sorti du four. Tout le monde a tenu un poussin, même les plus timides. Au retour, chacun a dessiné son animal préféré : les dessins sont affichés dans le couloir.',
    },
  },
  {
    key: 'clay',
    name: 'Atelier terre et argile',
    description: 'Chaque enfant façonne un petit bol à rapporter à la maison.',
    category: 'ART',
    on: -2,
    at: '09:30',
    minutes: 45,
    location: 'Salle des grands',
    classKey: 'gs',
    responsible: 'educ',
  },
  {
    key: 'puppets',
    name: 'Spectacle de marionnettes',
    description: '« Le hérisson et la lune », joué par l’équipe.',
    category: 'OTHER',
    on: 0,
    at: '10:30',
    minutes: 40,
    location: 'Salle de motricité',
    classKey: 'ps',
    responsible: 'anim',
  },
  {
    key: 'balance',
    name: 'Parcours d’équilibre',
    description: 'Poutre, cerceaux et tapis, à deux puis seul.',
    category: 'SPORT',
    on: 1,
    at: '10:15',
    minutes: 45,
    location: 'Salle de motricité',
    classKey: 'gs',
    responsible: 'educ',
  },
  {
    key: 'drums',
    name: 'Tambourins et darboukas',
    description: 'Une musicienne vient faire découvrir ses instruments.',
    category: 'MUSIC',
    on: 3,
    at: '10:30',
    minutes: 45,
    location: 'Salle des petits',
    classKey: 'ps',
    responsible: 'anim',
  },
];

const ADAM = ['Adam Zouari'];

const OBSERVATIONS: ObservationPlan[] = [
  {
    key: 'words',
    pupils: ADAM,
    category: 'LANGAGE',
    title: 'Il raconte ce qu’il a vu',
    content:
      'Au retour de la ferme, Adam a expliqué au groupe ce que mangent les chèvres, avec de vraies phrases. Il cherche ses mots et les trouve.',
    daysAgo: 1,
    author: 'anim',
  },
  {
    key: 'beam',
    pupils: ADAM,
    category: 'MOTRICITE',
    title: 'À l’aise sur la poutre',
    content: 'Adam traverse la poutre sans tenir la main et attend son tour sans pousser.',
    daysAgo: 2,
    author: 'anim',
  },
  {
    key: 'sharing',
    pupils: ADAM,
    category: 'SOCIAL',
    title: 'Il prête les voitures',
    content: 'Une dispute s’est réglée toute seule : Adam a proposé de jouer chacun son tour.',
    daysAgo: 4,
    author: 'anim',
  },
  {
    key: 'coat',
    pupils: ADAM,
    category: 'AUTONOMIE',
    title: 'Il met son manteau tout seul',
    content: 'Il reste la fermeture à remonter. À encourager aussi à la maison, sans se presser.',
    daysAgo: 5,
    author: 'anim',
  },
  {
    key: 'sorting',
    pupils: ADAM,
    category: 'COGNITIF',
    title: 'Il trie par couleur, puis par taille',
    content:
      'Adam a rangé les bouchons par couleur, puis il a recommencé du plus petit au plus grand.',
    daysAgo: 8,
    author: 'anim',
  },
  {
    key: 'fresco',
    pupils: [...ADAM, 'Lina Jaziri', 'Nour Bouazizi'],
    category: 'ARTISTIQUE',
    title: 'Une grande fresque de la mer',
    content: 'Le groupe a peint à trois une fresque de deux mètres. Elle est affichée à l’entrée.',
    daysAgo: 9,
    author: 'anim',
  },
  {
    key: 'counting',
    pupils: ['Sami Ben Romdhane', 'Eya Cherni'],
    category: 'COGNITIF',
    title: 'Compter jusqu’à dix',
    content:
      'Les enfants comptent dix pois chiches sans en oublier et savent dire qui en a le plus.',
    daysAgo: 3,
    author: 'educ',
  },
  {
    key: 'separation',
    pupils: ['Youssef Khelifi'],
    category: 'AUTRE',
    title: 'La séparation du matin',
    content: 'Dix minutes de larmes ces deux derniers matins. À suivre ensemble cette semaine.',
    daysAgo: 2,
    author: 'anim',
    isInternal: true,
  },
];

export function nurseryLifeRows(school: DemoSchool): SchoolRows {
  return mergeRows(
    journalRows(school, { pupils: school.pupils, activities: WORKSHOPS_TOLD, hasNap: true }),
    activityRows(school, ACTIVITIES),
    observationRows(school, OBSERVATIONS),
  );
}
