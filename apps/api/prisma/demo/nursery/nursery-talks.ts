/** What the team and the families of the kindergarten tell each other. */
import { sayDay } from '../demo-clock';
import type { DemoSchool } from '../demo-school';
import { mergeRows, type SchoolRows } from '../school-rows';
import {
  announcementRows,
  OFFICE_ANNOUNCEMENTS,
  OFFICE_TALK,
  talkRows,
  type AnnouncementPlan,
  type TalkPlan,
} from '../shared/talks';
import { photoDay, receptionDay, teamDay } from './nursery-agenda';

const TALKS: TalkPlan[] = [
  {
    key: 'adam',
    between: ['parent', 'anim'],
    messages: [
      {
        from: 'parent',
        daysAgo: 4,
        at: '18:20',
        body: 'Bonsoir, Adam a oublié son doudou, un lapin gris. L’avez-vous vu ?',
      },
      {
        from: 'anim',
        daysAgo: 3,
        at: '07:50',
        body: 'Bonjour, il est dans son casier, au chaud.',
      },
      {
        from: 'parent',
        daysAgo: 3,
        at: '08:05',
        body: 'Merci ! Nous arrivons un peu en retard aujourd’hui, vers 8 h 20.',
      },
      { from: 'anim', daysAgo: 3, at: '12:45', body: 'C’est noté, merci.' },
      {
        from: 'anim',
        daysAgo: 1,
        at: '11:15',
        body: 'Adam s’est cogné le front en jouant dans la cour. Une petite bosse, une compresse froide, et il est reparti jouer. Rien d’inquiétant.',
      },
    ],
  },
  {
    key: 'instalment',
    between: ['parent', 'admin'],
    messages: [
      {
        from: 'parent',
        daysAgo: 7,
        at: '12:30',
        body: 'Bonjour, est-il possible de régler la deuxième tranche de la garde en deux fois ?',
      },
      {
        from: 'admin',
        daysAgo: 7,
        at: '15:10',
        body: 'Bonjour, oui, bien sûr. Passez à l’accueil : un reçu vous sera remis à chaque versement.',
      },
      { from: 'parent', daysAgo: 7, at: '15:45', body: 'Merci beaucoup.' },
      {
        from: 'admin',
        daysAgo: 3,
        at: '17:10',
        body: 'Les rendez-vous avec l’équipe viennent d’ouvrir, dans la page Rendez-vous.',
      },
      {
        from: 'parent',
        daysAgo: 1,
        at: '19:40',
        body: 'Merci. J’ai réservé avec l’éducatrice d’Adam, et demandé un moment avec vous pour la deuxième tranche.',
      },
    ],
  },
  {
    key: 'paint',
    between: ['anim', 'admin'],
    messages: [
      {
        from: 'anim',
        daysAgo: 5,
        at: '12:40',
        body: 'Bonjour, il ne reste presque plus de peinture pour les ateliers. Peut-on en recommander ?',
      },
      {
        from: 'admin',
        daysAgo: 5,
        at: '14:50',
        body: 'Bonjour, oui. Donnez-moi les couleurs et je passe la commande.',
      },
      {
        from: 'anim',
        daysAgo: 5,
        at: '16:20',
        body: 'Bleu, jaune, rouge et blanc, un litre de chaque. Merci !',
      },
      {
        from: 'admin',
        daysAgo: 1,
        at: '17:20',
        body: 'La peinture est commandée, elle arrive sous trois jours.',
      },
    ],
  },
  {
    key: 'youssef',
    between: ['parent.khelifi', 'admin'],
    messages: [
      {
        from: 'parent.khelifi',
        daysAgo: 2,
        at: '08:10',
        body: 'Bonjour, Youssef pleure le matin depuis deux jours. Comment se passe la suite de la journée ?',
      },
      {
        from: 'admin',
        daysAgo: 2,
        at: '10:15',
        body: 'Bonjour, dix minutes après votre départ, il joue avec les autres. Nous restons attentifs.',
      },
      {
        from: 'parent.khelifi',
        daysAgo: 2,
        at: '12:40',
        body: 'Merci, cela me rassure. Puis-je en parler avec son éducatrice ?',
      },
      {
        from: 'admin',
        daysAgo: 1,
        at: '09:10',
        body: 'Bien sûr : ses créneaux libres sont dans la page Rendez-vous.',
      },
      {
        from: 'parent.khelifi',
        daysAgo: 1,
        at: '19:25',
        body: 'Je viens d’en demander un, merci.',
      },
    ],
  },
  OFFICE_TALK,
];

const announcements = (school: DemoSchool): AnnouncementPlan[] => [
  {
    key: 'photo',
    audience: 'ALL',
    daysAgo: 1,
    title: 'Photo de groupe — صورة القسم',
    body: `La photo de groupe a lieu ${sayDay(photoDay(school))} à 9 h, dans la cour des petits. Prévoyez une tenue qui ne craint rien.\n\nتُلتقط صورة القسم يوم ${sayDay(photoDay(school), 'ar')} على الساعة التاسعة صباحا في ساحة الصغار.`,
  },
  {
    key: 'team',
    audience: 'TEACHERS',
    daysAgo: 2,
    title: 'Réunion de l’équipe',
    body: `Nous nous retrouvons ${sayDay(teamDay(school))} à 17 h dans la salle des grands. Au programme : les ateliers du mois, la prochaine sortie et le spectacle de fin d’année.`,
  },
  {
    key: 'reception',
    audience: 'PARENTS',
    daysAgo: 3,
    title: 'Rencontre avec les éducatrices',
    body: `Les éducatrices vous reçoivent ${sayDay(receptionDay(school))} à partir de 16 h. Choisissez votre créneau dans la page Rendez-vous.`,
  },
  {
    key: 'clothes',
    audience: 'PARENTS',
    daysAgo: 6,
    title: 'Des affaires de rechange',
    body: 'Entre la peinture et les jeux d’eau, une tenue de rechange est vite utile. Glissez-en une dans le sac de votre enfant, avec son nom.',
  },
  ...OFFICE_ANNOUNCEMENTS,
];

export function nurseryTalkRows(school: DemoSchool): SchoolRows {
  return mergeRows(talkRows(school, TALKS), announcementRows(school, announcements(school)));
}
