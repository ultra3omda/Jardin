/** The appointments of the primary school and its year at a glance. */
import { addDays, openDay, weekdayOf } from '../demo-clock';
import type { DemoSchool } from '../demo-school';
import { mergeRows, type SchoolRows } from '../school-rows';
import { appointmentRows, meetingDays, type MeetingPlan } from '../shared/appointments';
import { calendarRows, saturdayBefore, type EventPlan } from '../shared/calendar';

/** The day to come on which the teachers receive all the families. */
const RECEPTION = 4;
const COUNCIL = 6;
const PHOTO = 7;

export const receptionDay = (school: DemoSchool): string => meetingDays(school)[RECEPTION - 1];
export const councilDay = (school: DemoSchool): string => meetingDays(school)[COUNCIL - 1];
export const photoDay = (school: DemoSchool): string => meetingDays(school)[PHOTO - 1];

const MEETINGS: MeetingPlan = {
  types: [
    { key: 'teacher', name: 'Rencontre avec l’enseignant', minutes: 20 },
    { key: 'direction', name: 'Entretien avec la direction', minutes: 30 },
    { key: 'health', name: 'Point santé avec l’infirmière', minutes: 15 },
  ],
  slots: [
    {
      host: 'prof',
      type: 'teacher',
      day: -2,
      at: '16:00',
      booked: {
        parent: 'parent.mansour',
        pupil: 'Yacine Mansour',
        status: 'COMPLETED',
        note: 'Parler de la lecture à la maison.',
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
        parent: 'parent.khaldi',
        pupil: 'Ines Khaldi',
        status: 'NO_SHOW',
        askedDaysAgo: 7,
        settledDaysAgo: 1,
      },
    },
    {
      host: 'prof',
      type: 'teacher',
      day: 2,
      at: '16:00',
      booked: {
        parent: 'parent',
        pupil: 'Lina Ben Ali',
        status: 'CONFIRMED',
        note: 'Faire le point sur la lecture.',
        askedDaysAgo: 2,
        settledDaysAgo: 1,
      },
    },
    { host: 'prof', type: 'teacher', day: 2, at: '16:20' },
    {
      host: 'admin',
      type: 'direction',
      day: 3,
      at: '10:00',
      booked: {
        parent: 'parent',
        pupil: 'Lina Ben Ali',
        status: 'REQUESTED',
        note: 'La deuxième tranche de la scolarité, en deux versements.',
        askedDaysAgo: 1,
      },
    },
    { host: 'admin', type: 'direction', day: 3, at: '10:30' },
    { host: 'infirmerie', type: 'health', day: 3, at: '14:00' },
    { host: 'prof', type: 'teacher', day: RECEPTION, at: '16:00' },
    { host: 'prof', type: 'teacher', day: RECEPTION, at: '16:20' },
    { host: 'prof', type: 'teacher', day: RECEPTION, at: '16:40' },
    {
      host: 'prof.fr',
      type: 'teacher',
      day: RECEPTION,
      at: '16:00',
      booked: {
        parent: 'parent.riahi',
        pupil: 'Walid Riahi',
        status: 'REQUESTED',
        askedDaysAgo: 1,
      },
    },
    { host: 'prof.fr', type: 'teacher', day: RECEPTION, at: '16:20' },
    { host: 'prof.math', type: 'teacher', day: RECEPTION, at: '16:00' },
    { host: 'admin', type: 'direction', day: 5, at: '10:00' },
  ],
};

/** From Monday to Friday, the week before the last one of the term that runs. */
function testWeek({ clock }: DemoSchool): { from: string; to: string } {
  const lastWeek = addDays(clock.term.endDate, -7);
  const monday = addDays(lastWeek, 1 - weekdayOf(lastWeek));
  return { from: openDay(monday, 1), to: openDay(addDays(monday, 4), -1) };
}

function events(school: DemoSchool): EventPlan[] {
  const [, year] = school.clock.schoolYear.split('-');
  return [
    {
      key: 'reception',
      title: 'Rencontre avec les enseignants',
      type: 'MEETING',
      from: receptionDay(school),
      notes: 'De 16 h à 17 h, sur rendez-vous.',
    },
    {
      key: 'photo',
      title: 'Photo de classe',
      type: 'EVENT',
      from: photoDay(school),
      notes: 'À 9 h, avec le tablier de l’école.',
    },
    {
      key: 'tests',
      title: 'Évaluations du trimestre',
      type: 'EXAM',
      ...testWeek(school),
      notes: 'Les cours ont lieu aux heures habituelles.',
    },
    {
      key: 'open-day',
      title: 'Journée portes ouvertes',
      type: 'EVENT',
      from: saturdayBefore(`${year}-05-20`),
      notes: 'De 9 h à 13 h, visites guidées par les élèves de CE2.',
    },
    {
      key: 'party',
      title: 'Fête de l’école',
      type: 'EVENT',
      from: saturdayBefore(`${year}-06-20`),
      notes: 'Chorale, théâtre et exposition des travaux des élèves.',
    },
  ];
}

export function primaryAgendaRows(school: DemoSchool): SchoolRows {
  return mergeRows(appointmentRows(school, MEETINGS), calendarRows(school, events(school)));
}
