/** What happened between pupils of the primary school, and how it was settled. */
import type { DisciplineSeverity } from '@prisma/client';

import { toDateColumn } from '../../../src/attendance/classroom/calendar-day';
import { instantAt } from '../demo-clock';
import { pupilNamed, type DemoSchool } from '../demo-school';
import type { SchoolRows } from '../school-rows';

interface IncidentPlan {
  key: string;
  pupil: string;
  type: DisciplineSeverity;
  daysAgo: number;
  description: string;
  sanction?: string;
  /** Account of who reported it. */
  reporter: string;
  settled?: { daysAgo: number; note: string };
}

const INCIDENTS: IncidentPlan[] = [
  {
    key: 'talking',
    pupil: 'Karim Ben Ali',
    type: 'MINOR',
    daysAgo: 7,
    description: 'Bavardages répétés pendant la leçon de mathématiques.',
    sanction: 'Un mot dans le carnet de liaison',
    reporter: 'prof.math',
    settled: { daysAgo: 3, note: 'Vu avec sa maman. La semaine s’est bien passée depuis.' },
  },
  {
    key: 'stairs',
    pupil: 'Bilel Ouni',
    type: 'MINOR',
    daysAgo: 1,
    description: 'A couru dans l’escalier malgré les rappels.',
    reporter: 'prof',
  },
  {
    key: 'yard',
    pupil: 'Hamza Jbeli',
    type: 'MAJOR',
    daysAgo: 9,
    description: 'Dispute dans la cour : a poussé un camarade, sans blessure.',
    sanction: 'Des excuses et une récréation près de l’enseignant',
    reporter: 'prof',
    settled: {
      daysAgo: 7,
      note: 'Les deux enfants se sont réconciliés, les parents sont prévenus.',
    },
  },
  {
    key: 'pencils',
    pupil: 'Walid Riahi',
    type: 'MAJOR',
    daysAgo: 2,
    description: 'A caché la trousse d’un camarade et a refusé de la rendre.',
    sanction: 'Rendez-vous demandé aux parents',
    reporter: 'prof.fr',
  },
];

const REPORTED_AT = '12:20';
const SETTLED_AT = '16:30';

export function disciplineRows(school: DemoSchool): SchoolRows {
  const { pastDays } = school.clock;
  return {
    DisciplineIncident: INCIDENTS.map(({ key, pupil, daysAgo, reporter, settled, ...facts }) => {
      const { id, classId } = pupilNamed(school, pupil);
      const day = pastDays[daysAgo - 1];
      return {
        id: school.rowId('incident', key),
        studentId: id,
        classId,
        ...facts,
        occurredAt: toDateColumn(day),
        reportedById: school.accountId(reporter),
        createdAt: instantAt(day, REPORTED_AT),
        ...(settled
          ? {
              status: 'RESOLVED' as const,
              resolutionNote: settled.note,
              resolvedAt: instantAt(pastDays[settled.daysAgo - 1], SETTLED_AT),
              resolvedById: school.accountId('admin'),
            }
          : {}),
      };
    }),
  };
}
