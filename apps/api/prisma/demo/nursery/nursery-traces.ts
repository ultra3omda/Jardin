/** What the director of the kindergarten finds in the activity journal. */
import { pupilNamed, type DemoSchool } from '../demo-school';
import type { SchoolRows } from '../school-rows';
import { changed, traceRows, type TracePlan } from '../shared/traces';

export function nurseryTraceRows(school: DemoSchool): SchoolRows {
  const adam = pupilNamed(school, 'Adam Zouari');
  const [lastDay] = school.clock.pastDays;
  const plans: TracePlan[] = [
    {
      by: 'anim',
      daysAgo: 1,
      at: '17:05',
      action: 'journal.updated',
      resource: 'journal',
      metadata: {
        date: lastDay,
        entries: [
          {
            entryId: school.rowId('log', adam.key, lastDay),
            studentId: adam.id,
            originalAuthorId: school.accountId('anim'),
            fields: ['generalNote'],
          },
        ],
      },
    },
    {
      by: 'educ',
      daysAgo: 2,
      at: '16:20',
      action: 'activity.updated',
      resource: 'activity',
      metadata: {
        activityId: school.rowId('activity', 'balance'),
        ...changed('durationMin', 30, 45),
      },
    },
  ];
  return traceRows(school, plans);
}
