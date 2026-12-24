'use client';

import { Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { useFormats } from '@/lib/i18n/use-formats';
import { cn } from '@/lib/utils';

import { subjectColours } from './subject-colours';

const WORKING_DAYS = 5;

export interface GridLesson {
  id: string;
  /** 1 is Monday. */
  dayOfWeek: number;
  periodStart: string;
  periodEnd: string;
  subject: string;
  room?: string | null;
}

interface Props<T> {
  lessons: readonly T[];
  /** What is written under the subject: who teaches, or in which class. */
  detailOf: (lesson: T) => ReactNode;
  /** Left out for those who can only read. */
  onRemove?: (lesson: T) => void;
}

/**
 * The lessons of a week. There is a row for each time a lesson starts, so none is left out
 * whatever the hours of the school; Saturday and Sunday show when something is taught then;
 * lessons that start together share a cell.
 */
export function TimetableGrid<T extends GridLesson>({ lessons, detailOf, onRemove }: Props<T>) {
  const t = useTranslations('schedule');
  const { weekdayTitle } = useFormats();
  const times = [...new Set(lessons.map((lesson) => lesson.periodStart))].sort();
  const lastDay = Math.max(WORKING_DAYS, ...lessons.map((lesson) => lesson.dayOfWeek));
  const days = Array.from({ length: lastDay }, (_, index) => index + 1);
  const colours = subjectColours(lessons.map((lesson) => lesson.subject));

  return (
    <div className="overflow-x-auto rounded-lg border bg-card">
      <table className="w-full min-w-[40rem] text-xs" aria-label={t('title')}>
        <thead>
          <tr className="border-b bg-muted/50 text-muted-foreground">
            <th scope="col" className="w-16 px-3 py-3 text-start font-semibold">
              {t('hour')}
            </th>
            {days.map((dayOfWeek) => (
              <th key={dayOfWeek} scope="col" className="px-2 py-3 text-start font-semibold">
                {weekdayTitle(dayOfWeek)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {times.map((time) => (
            <tr key={time} className="border-b align-top last:border-0">
              <th scope="row" className="px-3 py-3 text-start font-normal tabular-nums">
                {time}
              </th>
              {days.map((dayOfWeek) => (
                <td key={dayOfWeek} className="space-y-1 px-1 py-1.5">
                  {lessons
                    .filter((l) => l.periodStart === time && l.dayOfWeek === dayOfWeek)
                    .map((lesson) => (
                      <LessonCard
                        key={lesson.id}
                        lesson={lesson}
                        colour={colours.get(lesson.subject)}
                        detail={detailOf(lesson)}
                        onRemove={onRemove && (() => onRemove(lesson))}
                      />
                    ))}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

interface LessonCardProps {
  lesson: GridLesson;
  colour: string | undefined;
  detail: ReactNode;
  onRemove?: () => void;
}

function LessonCard({ lesson, colour, detail, onRemove }: LessonCardProps) {
  const tCommon = useTranslations('common');
  const { list, weekday } = useFormats();
  const { subject, dayOfWeek, periodStart, periodEnd, room } = lesson;
  const about = list([subject, `${weekday(dayOfWeek)} ${periodStart}`]);
  return (
    <div className={cn('relative rounded-md border px-2 py-1.5', colour, onRemove && 'pe-8')}>
      <p className="font-medium leading-tight">{subject}</p>
      <p className="mt-0.5 tabular-nums">
        {periodStart}–{periodEnd}
      </p>
      {detail && <p className="mt-0.5">{detail}</p>}
      {room && <p className="mt-0.5">{room}</p>}
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={tCommon('labelled', { label: tCommon('delete'), value: about })}
          className="absolute end-0.5 top-0.5 inline-flex h-7 w-7 items-center justify-center rounded hover:bg-background/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
