/** What the team and the families of the primary school tell each other. */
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
import { councilDay, photoDay, receptionDay } from './primary-agenda';

const TALKS: TalkPlan[] = [
  {
    key: 'lina',
    between: ['parent', 'prof'],
    messages: [
      {
        from: 'parent',
        daysAgo: 4,
        at: '18:40',
        body: 'Bonsoir, Lina a oublié son livre de lecture en classe. Pouvez-vous le lui redonner ?',
      },
      {
        from: 'prof',
        daysAgo: 3,
        at: '07:50',
        body: 'Bonjour, il est sur mon bureau, elle l’aura ce matin.',
      },
      {
        from: 'parent',
        daysAgo: 3,
        at: '08:05',
        body: 'Merci ! Nous arrivons un peu en retard aujourd’hui, vers 8 h 20.',
      },
      { from: 'prof', daysAgo: 3, at: '12:20', body: 'C’est noté, merci.' },
      {
        from: 'prof',
        daysAgo: 1,
        at: '16:40',
        body: 'Lina a lu une phrase entière devant la classe aujourd’hui. Félicitez-la de ma part !',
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
        body: 'Bonjour, est-il possible de régler la deuxième tranche de la scolarité en deux fois ?',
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
        body: 'Merci. J’ai réservé avec l’enseignant de Lina, et demandé un moment avec vous pour la deuxième tranche.',
      },
    ],
  },
  {
    key: 'projector',
    between: ['prof', 'admin'],
    messages: [
      {
        from: 'prof',
        daysAgo: 5,
        at: '12:35',
        body: 'Bonjour, le vidéoprojecteur de la Salle 1 ne s’allume plus. Puis-je en emprunter un autre ?',
      },
      {
        from: 'admin',
        daysAgo: 5,
        at: '14:50',
        body: 'Bonjour, prenez celui de la Salle 2. Un technicien s’occupe du vôtre.',
      },
      { from: 'prof', daysAgo: 4, at: '12:30', body: 'Il est réparé, merci !' },
      {
        from: 'admin',
        daysAgo: 1,
        at: '17:20',
        body: 'Parfait. Il reste des notes à saisir pour la dernière dictée, les familles les attendent.',
      },
    ],
  },
  {
    key: 'walid',
    between: ['admin', 'parent.riahi'],
    messages: [
      {
        from: 'admin',
        daysAgo: 2,
        at: '16:45',
        body: 'Bonjour, nous aimerions vous voir au sujet de Walid et de son enseignante. Rien de grave. Quel moment vous arrange ?',
      },
      {
        from: 'parent.riahi',
        daysAgo: 2,
        at: '18:20',
        body: 'Bonjour, merci de m’avoir écrit. En fin d’après-midi, c’est possible ?',
      },
      {
        from: 'admin',
        daysAgo: 1,
        at: '08:40',
        body: 'Oui, à partir de 16 h : les créneaux libres sont dans la page Rendez-vous.',
      },
      {
        from: 'parent.riahi',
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
    title: 'Photo de classe — صورة القسم',
    body: `La photo de classe a lieu ${sayDay(photoDay(school))} à 9 h. Chaque enfant vient avec le tablier de l’école.\n\nتُلتقط صورة القسم يوم ${sayDay(photoDay(school), 'ar')} على الساعة التاسعة صباحا. يرتدي كل تلميذ ميدعة المدرسة.`,
  },
  {
    key: 'council',
    audience: 'TEACHERS',
    daysAgo: 2,
    title: 'Conseil des enseignants',
    body: `Nous nous retrouvons ${sayDay(councilDay(school))} à 17 h en salle des maîtres. Au programme : les notes du trimestre, les prochaines sorties et la fête de l’école.`,
  },
  {
    key: 'reception',
    audience: 'PARENTS',
    daysAgo: 3,
    title: 'Rencontre avec les enseignants',
    body: `Les enseignants vous reçoivent ${sayDay(receptionDay(school))} à partir de 16 h. Choisissez votre créneau dans la page Rendez-vous.`,
  },
  {
    key: 'menus',
    audience: 'PARENTS',
    daysAgo: 6,
    title: 'Les menus de la cantine sont en ligne',
    body: 'Vous trouverez dans la page Cantine les menus de cette semaine et de la suivante, avec leurs allergènes.',
  },
  ...OFFICE_ANNOUNCEMENTS,
];

export function primaryTalkRows(school: DemoSchool): SchoolRows {
  return mergeRows(talkRows(school, TALKS), announcementRows(school, announcements(school)));
}
