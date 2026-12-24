/** The appointments of the kindergarten and its year at a glance. */
import type { DemoSchool } from '../demo-school';
import { mergeRows, type SchoolRows } from '../school-rows';
import { appointmentRows, meetingDays, type MeetingPlan } from '../shared/appointments';
import { calendarRows, saturdayBefore, type EventPlan } from '../shared/calendar';

/** The day to come on which the educators receive all the families. */
const RECEPTION = 4;
const TEAM_MEETING = 6;
const PHOTO = 7;

export const receptionDay = (school: DemoSchool): string => meetingDays(school)[RECEPTION - 1];
export const teamDay = (school: DemoSchool): string => meetingDays(school)[TEAM_MEETING - 1];
export const photoDay = (school: DemoSchool): string => meetingDays(school)[PHOTO - 1];

const MEETINGS: MeetingPlan = {
  types: [
    { key: 'educator', name: 'Rencontre avec l’éducatrice', minutes: 20 },
    { key: 'direction', name: 'Entretien avec la direction', minutes: 30 },
    { key: 'first-days', name: 'Adaptation et premiers jours', minutes: 30 },
  ],
  slots: [
    {
      host: 'anim',
      type: 'educator',
      day: -2,
      at: '16:00',
      booked: {
        parent: 'parent.bouazizi',
        pupil: 'Nour Bouazizi',
        status: 'COMPLETED',
        note: 'L’eczéma de Nour et sa crème du midi.',
        askedDaysAgo: 6,
        settledDaysAgo: 1,
      },
    },
    {
      host: 'admin',
      type: 'direction',
      day: -3,
      at: '10:00',
      booked: {
        parent: 'parent.cherni',
        pupil: 'Eya Cherni',
        status: 'NO_SHOW',
        askedDaysAgo: 7,
        settledDaysAgo: 1,
      },
    },
    {
      host: 'anim',
      type: 'educator',
      day: 2,
      at: '16:00',
      booked: {
        parent: 'parent',
        pupil: 'Adam Zouari',
        status: 'CONFIRMED',
        note: 'Savoir comment se passe la sieste.',
        askedDaysAgo: 2,
        settledDaysAgo: 1,
      },
    },
    { host: 'anim', type: 'educator', day: 2, at: '16:20' },
    {
      host: 'admin',
      type: 'direction',
      day: 3,
      at: '10:00',
      booked: {
        parent: 'parent',
        pupil: 'Adam Zouari',
        status: 'REQUESTED',
        note: 'La deuxième tranche de la garde, en deux versements.',
        askedDaysAgo: 1,
      },
    },
    { host: 'admin', type: 'first-days', day: 3, at: '10:30' },
    { host: 'anim', type: 'educator', day: RECEPTION, at: '16:00' },
    {
      host: 'anim',
      type: 'educator',
      day: RECEPTION,
      at: '16:20',
      booked: {
        parent: 'parent.khelifi',
        pupil: 'Youssef Khelifi',
        status: 'REQUESTED',
        note: 'Les pleurs du matin.',
        askedDaysAgo: 1,
      },
    },
    { host: 'anim', type: 'educator', day: RECEPTION, at: '16:40' },
    { host: 'educ', type: 'educator', day: RECEPTION, at: '16:00' },
    { host: 'educ', type: 'educator', day: RECEPTION, at: '16:20' },
    { host: 'admin', type: 'direction', day: 5, at: '10:00' },
  ],
};

function events(school: DemoSchool): EventPlan[] {
  const [, year] = school.clock.schoolYear.split('-');
  return [
    {
      key: 'reception',
      title: 'Rencontre avec les éducatrices',
      type: 'MEETING',
      from: receptionDay(school),
      notes: 'De 16 h à 17 h, sur rendez-vous.',
    },
    {
      key: 'photo',
      title: 'Photo de groupe',
      type: 'EVENT',
      from: photoDay(school),
      notes: 'À 9 h, dans la cour des petits.',
    },
    {
      key: 'grandparents',
      title: 'Goûter des grands-parents',
      type: 'EVENT',
      from: saturdayBefore(`${year}-02-15`),
      notes: 'À 10 h. Chaque enfant invite ses grands-parents ou un proche.',
    },
    {
      key: 'open-day',
      title: 'Matinée portes ouvertes',
      type: 'EVENT',
      from: saturdayBefore(`${year}-05-20`),
      notes: 'De 9 h à 12 h, pour les familles des futurs petits.',
    },
    {
      key: 'party',
      title: 'Spectacle de fin d’année',
      type: 'EVENT',
      from: saturdayBefore(`${year}-06-20`),
      notes: 'Chants, danses et exposition des dessins.',
    },
  ];
}

export function nurseryAgendaRows(school: DemoSchool): SchoolRows {
  return mergeRows(appointmentRows(school, MEETINGS), calendarRows(school, events(school)));
}
