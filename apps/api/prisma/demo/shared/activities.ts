/** Workshops and outings, who takes part in them, and what the families read afterwards. */
import type { ActivityCategory } from '@prisma/client';

import { instantAt } from '../demo-clock';
import { classOf, type DemoSchool } from '../demo-school';
import type { RowOf, SchoolRows } from '../school-rows';
import { wasHere } from './presence';

export interface ActivityPlan {
  key: string;
  name: string;
  description: string;
  category: ActivityCategory;
  /** 0 for today, -3 for three school days ago, 2 for the second one to come. */
  on: number;
  at: string;
  minutes: number;
  location: string;
  classKey: string;
  /** Account of who takes care of it. */
  responsible: string;
  report?: { title: string; summary: string };
}

const REPORTED_AT = '17:00';

export function activityRows(school: DemoSchool, plans: ActivityPlan[]): SchoolRows {
  const reported = plans.flatMap(({ report, ...plan }) => (report ? [{ plan, report }] : []));
  return {
    Activity: plans.map((plan) => ({
      id: activityId(school, plan),
      name: plan.name,
      description: plan.description,
      category: plan.category,
      scheduledAt: instantAt(dayOf(school, plan), plan.at),
      durationMin: plan.minutes,
      location: plan.location,
      responsibleUserId: school.accountId(plan.responsible),
      classId: classOf(school, plan.classKey).id,
    })),
    ActivityParticipation: plans.flatMap((plan) => participationRows(school, plan)),
    ActivityReport: reported.map(({ plan, report }) => ({
      id: school.rowId('report', plan.key),
      activityId: activityId(school, plan),
      ...report,
      photoUrls: [],
      visibleToParent: true,
      generatedById: school.accountId(plan.responsible),
      generatedAt: instantAt(dayOf(school, plan), REPORTED_AT),
    })),
  };
}

const activityId = (school: DemoSchool, { key }: Pick<ActivityPlan, 'key'>): string =>
  school.rowId('activity', key);

function dayOf({ clock }: DemoSchool, { on }: Pick<ActivityPlan, 'on'>): string {
  if (on === 0) return clock.today;
  return on < 0 ? clock.pastDays[-on - 1] : clock.nextDays[on - 1];
}

/** The whole class, without those who were not there that day. */
function participationRows(
  school: DemoSchool,
  plan: ActivityPlan,
): RowOf<'ActivityParticipation'>[] {
  return classOf(school, plan.classKey)
    .pupils.filter((pupil) => plan.on >= 0 || wasHere(school, pupil, -plan.on))
    .map((pupil) => ({
      id: school.rowId('part', plan.key, pupil.key),
      activityId: activityId(school, plan),
      studentId: pupil.id,
    }));
}
