/** The day of a kindergarten: no subjects, but moments that come back every day. */
import type { DemoClass, DemoSchool } from '../demo-school';
import type { RowOf, SchoolRows } from '../school-rows';

/** The word Klasso itself writes for somebody in charge of a group. */
const IN_CHARGE = 'Éducatrice du groupe';

const SATURDAY = 6;
const SATURDAY_ENDS_AT = '13:00';

interface Moment {
  from: string;
  to: string;
  name: string;
  room?: string;
}

/** Stands for the workshop of the day in the plans below. */
const WORKSHOP = 'workshop';

const ROUTINES: Record<string, Moment[]> = {
  ps: [
    { from: '08:00', to: '08:45', name: 'Accueil et jeux libres' },
    { from: '08:45', to: '09:15', name: 'Regroupement et comptines' },
    { from: '09:15', to: '10:00', name: 'Motricité', room: 'Salle de motricité' },
    { from: '10:00', to: '10:30', name: 'Collation et récréation', room: 'Cour des petits' },
    { from: '10:30', to: '11:30', name: WORKSHOP },
    { from: '11:30', to: '12:15', name: 'Repas', room: 'Cantine' },
    { from: '12:15', to: '14:30', name: 'Sieste', room: 'Dortoir' },
    { from: '14:30', to: '15:00', name: 'Goûter' },
    { from: '15:00', to: '16:00', name: 'Jeux et départ' },
  ],
  gs: [
    { from: '08:00', to: '08:45', name: 'Accueil et jeux libres' },
    { from: '08:45', to: '09:30', name: 'Regroupement et langage' },
    { from: '09:30', to: '10:15', name: WORKSHOP },
    { from: '10:15', to: '11:00', name: 'Motricité', room: 'Salle de motricité' },
    { from: '11:00', to: '11:30', name: 'Collation et récréation', room: 'Cour des grands' },
    { from: '11:30', to: '12:15', name: 'Conte et marionnettes' },
    { from: '12:15', to: '13:00', name: 'Repas', room: 'Cantine' },
    { from: '13:00', to: '14:15', name: 'Sieste ou temps calme' },
    { from: '14:15', to: '15:00', name: 'Jeux de construction' },
    { from: '15:00', to: '15:30', name: 'Goûter' },
    { from: '15:30', to: '16:00', name: 'Jeux et départ' },
  ],
};

/** One workshop for each day of the week, from Monday. */
const WORKSHOPS: Record<string, string[]> = {
  ps: ['Peinture', 'Pâte à modeler', 'Chants et rondes', 'Jardinage', 'Collage', 'Lecture'],
  gs: [
    'Premiers mots en arabe',
    'Peinture',
    'Jeux de nombres',
    'Musique',
    'Petites expériences',
    'Cuisine',
  ],
};

export function routineRows(school: DemoSchool): SchoolRows {
  return {
    ClassTeacher: school.classes.map(({ id, key, teacherId }) => ({
      id: school.rowId('team', key),
      classId: id,
      teacherUserId: teacherId,
      subject: IN_CHARGE,
      isMainTeacher: true,
    })),
    TimeSlot: school.classes.flatMap((group) =>
      WORKSHOPS[group.key].flatMap((workshop, i) => dayRows(school, group, i + 1, workshop)),
    ),
  };
}

function dayRows(
  school: DemoSchool,
  group: DemoClass,
  dayOfWeek: number,
  workshop: string,
): RowOf<'TimeSlot'>[] {
  return ROUTINES[group.key]
    .filter(({ to }) => dayOfWeek !== SATURDAY || to <= SATURDAY_ENDS_AT)
    .map(({ from, to, name, room }) => ({
      id: school.rowId('slot', group.key, dayOfWeek, from),
      classId: group.id,
      dayOfWeek,
      periodStart: from,
      periodEnd: to,
      subject: name === WORKSHOP ? `Atelier : ${workshop.toLowerCase()}` : name,
      teacherUserId: group.teacherId,
      room: room ?? group.room,
    }));
}
