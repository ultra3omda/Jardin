/** What the team notices of what a child learns, for the family or for itself. */
import type { ObservationCategory } from '@prisma/client';

import { instantAt } from '../demo-clock';
import { pupilNamed, type DemoSchool } from '../demo-school';
import type { SchoolRows } from '../school-rows';

export interface ObservationPlan {
  key: string;
  /** Several children when the same words are written for a group. */
  pupils: string[];
  category: ObservationCategory;
  title: string;
  content: string;
  /** So many school days ago. */
  daysAgo: number;
  /** Account of who wrote it. */
  author: string;
  /** Kept between colleagues. */
  isInternal?: boolean;
}

const WRITTEN_AT = '15:45';

export function observationRows(school: DemoSchool, plans: ObservationPlan[]): SchoolRows {
  return {
    Observation: plans.flatMap(({ key, pupils, daysAgo, author, isInternal, ...text }) => {
      const observedAt = instantAt(school.clock.pastDays[daysAgo - 1], WRITTEN_AT);
      return pupils.map((name) => {
        const pupil = pupilNamed(school, name);
        return {
          id: school.rowId('obs', key, pupil.key),
          studentId: pupil.id,
          authorId: school.accountId(author),
          ...text,
          observedAt,
          visibleToParent: !isInternal,
          batchId: pupils.length > 1 ? school.rowId('batch', key) : null,
          createdAt: observedAt,
        };
      });
    }),
  };
}
