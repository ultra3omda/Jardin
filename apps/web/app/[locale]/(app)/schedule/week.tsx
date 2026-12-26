'use client';

import type { ReactNode } from 'react';

import { TimetableGrid, type GridLesson } from '@/components/classes/timetable-grid';
import { WeekByDay } from '@/components/classes/week-by-day';

interface Props<T> {
  lessons: readonly T[];
  /** What is written under the subject: who teaches, or in which class. */
  detailOf: (lesson: T) => ReactNode;
  /** The week of the school year in progress: today and the lesson being given are marked. */
  isCurrent: boolean;
}

/** A week to read: the whole grid where there is room for it, one day at a time on a phone. */
export function Week<T extends GridLesson>(props: Props<T>) {
  return (
    <>
      <div className="sm:hidden">
        <WeekByDay {...props} />
      </div>
      <div className="hidden sm:block">
        <TimetableGrid {...props} />
      </div>
    </>
  );
}
