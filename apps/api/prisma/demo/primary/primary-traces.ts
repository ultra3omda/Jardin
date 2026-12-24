/** What the director of the primary school finds in the activity journal. */
import { classOf, pupilNamed, type DemoSchool } from '../demo-school';
import type { SchoolRows } from '../school-rows';
import { changed, traceRows, type TracePlan } from '../shared/traces';

export function primaryTraceRows(school: DemoSchool): SchoolRows {
  const plans: TracePlan[] = [
    {
      by: 'admin',
      daysAgo: 3,
      at: '16:30',
      action: 'discipline.resolved',
      resource: 'discipline_incident',
      metadata: {
        incidentId: school.rowId('incident', 'talking'),
        studentId: pupilNamed(school, 'Karim Ben Ali').id,
        reportedById: school.accountId('prof.math'),
        fields: ['resolutionNote'],
      },
    },
    {
      by: 'prof',
      daysAgo: 1,
      at: '12:25',
      action: 'evaluation.updated',
      resource: 'evaluation',
      metadata: {
        evaluationId: school.rowId('eval', 'cpa', 'next'),
        classId: classOf(school, 'cpa').id,
        gradeCount: 0,
        ...changed('title', 'Lecture', 'Lecture : la petite graine'),
      },
    },
    {
      by: 'prof',
      daysAgo: 1,
      at: '15:50',
      action: 'homework.updated',
      resource: 'homework',
      metadata: {
        homeworkId: school.rowId('homework', 'sound'),
        ...changed('title', 'Lire la page 24', 'Lire la page du son « ou »'),
      },
    },
  ];
  return traceRows(school, plans);
}
