'use client';

import { useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';

import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { cn } from '@/lib/utils';

import { subjectColours } from './subject-colours';
import type { GridLesson } from './timetable-grid';
import { daysOf, useSchoolNow } from './week-days';

interface Props<T> {
  lessons: readonly T[];
  /** What is written under the subject: who teaches, or in which class. */
  detailOf: (lesson: T) => ReactNode;
  /** The week being lived: it opens on today, which is told from the other days. */
  isCurrent?: boolean;
}

/**
 * The week on a phone: one day at a time, as a list, so that nothing scrolls sideways. It opens
 * on today when something is taught today, on the first day with a lesson otherwise.
 */
export function WeekByDay<T extends GridLesson>({
  lessons,
  detailOf,
  isCurrent = false,
}: Props<T>) {
  const t = useSchoolTexts('schedule');
  const { weekdayTitle } = useFormats();
  const now = useSchoolNow();
  const today = isCurrent ? now.dayOfWeek : undefined;
  const taught = lessons.map((lesson) => lesson.dayOfWeek);
  const [chosen, setChosen] = useState<number | null>(null);
  const firstTaught = taught.length > 0 ? Math.min(...taught) : 1;
  const day = chosen ?? (today !== undefined && taught.includes(today) ? today : firstTaught);
  const colours = subjectColours(lessons.map((lesson) => lesson.subject));
  const ofDay = lessons
    .filter((lesson) => lesson.dayOfWeek === day)
    .sort((a, b) => a.periodStart.localeCompare(b.periodStart));

  return (
    <div className="space-y-4">
      <DayPills days={daysOf(lessons)} chosen={day} today={today} onChoose={setChosen} />
      {ofDay.length === 0 ? (
        <p className="py-2 text-sm text-muted-foreground">{t('noLessonThatDay')}</p>
      ) : (
        <ol aria-label={weekdayTitle(day)} className="space-y-2">
          {ofDay.map((lesson) => (
            <li key={lesson.id} className="flex gap-3">
              <p className="w-12 shrink-0 pt-2 text-sm tabular-nums leading-5 text-muted-foreground">
                <span className="block text-foreground">{lesson.periodStart}</span>
                {lesson.periodEnd}
              </p>
              <div
                className={cn(
                  'min-w-0 flex-1 rounded-md border-s-[3px] px-3 py-2 text-sm leading-5',
                  colours.get(lesson.subject),
                )}
              >
                <p className="break-words font-semibold">{lesson.subject}</p>
                <LessonDetail>{detailOf(lesson)}</LessonDetail>
                <LessonDetail>{lesson.room}</LessonDetail>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function LessonDetail({ children }: { children: ReactNode }) {
  return children ? <p className="break-words">{children}</p> : null;
}

interface DayPillsProps {
  days: readonly number[];
  chosen: number;
  /** Left out when the week shown is not the one being lived. */
  today?: number;
  onChoose: (dayOfWeek: number) => void;
}

/** One pill for each day of the week: the chosen one is filled, today is in the colour that acts. */
function DayPills({ days, chosen, today, onChoose }: DayPillsProps) {
  const t = useTranslations('schedule');
  const { day, weekdayTitle } = useFormats();
  // The first of January 2024 was a Monday.
  const shortName = (dayOfWeek: number) => day(`2024-01-0${dayOfWeek}`, { weekday: 'short' });
  return (
    <div role="group" aria-label={t('dayShown')} className="flex gap-1">
      {days.map((dayOfWeek) => {
        const isChosen = dayOfWeek === chosen;
        return (
          <button
            key={dayOfWeek}
            type="button"
            aria-pressed={isChosen}
            aria-current={dayOfWeek === today ? 'date' : undefined}
            aria-label={weekdayTitle(dayOfWeek)}
            onClick={() => onChoose(dayOfWeek)}
            className={cn(
              'min-h-11 min-w-0 flex-1 rounded-full px-1 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
              isChosen
                ? 'bg-primary font-semibold text-primary-foreground'
                : 'bg-sunken font-medium hover:bg-accent',
              !isChosen && (dayOfWeek === today ? 'text-primary' : 'text-foreground'),
            )}
          >
            {shortName(dayOfWeek)}
          </button>
        );
      })}
    </div>
  );
}
