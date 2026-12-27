'use client';

import { Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { Table, TableBody, TableHead, Th } from '@/components/ui/data-table';
import { useFormats } from '@/lib/i18n/use-formats';
import { cn } from '@/lib/utils';

import { subjectColours } from './subject-colours';
import { daysOf, useSchoolNow } from './week-days';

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
  /**
   * The week being lived: today and the lesson in progress are marked. Left out for the timetable
   * of another school year, and for one that is being filled.
   */
  isCurrent?: boolean;
}

/**
 * The lessons of a week. There is a row for each time a lesson starts, so none is left out
 * whatever the hours of the school; Saturday and Sunday show when something is taught then;
 * lessons that start together share a cell. In the week being lived, today's column has its
 * heading in the colour that acts, and a line above the lesson in progress: none during a break.
 */
export function TimetableGrid<T extends GridLesson>({
  lessons,
  detailOf,
  onRemove,
  isCurrent = false,
}: Props<T>) {
  const t = useTranslations('schedule');
  const now = useSchoolNow();
  const today = isCurrent ? now.dayOfWeek : undefined;
  const times = [...new Set(lessons.map((lesson) => lesson.periodStart))].sort();
  const days = daysOf(lessons);
  const colours = subjectColours(lessons.map((lesson) => lesson.subject));
  /** Whether a lesson that starts at this time is being given today, at the hour it is. */
  const isGivenNow = (time: string) =>
    lessons.some(
      ({ dayOfWeek, periodStart, periodEnd }) =>
        dayOfWeek === today && periodStart === time && time <= now.time && now.time < periodEnd,
    );

  return (
    <Table label={t('title')} className="min-w-[40rem]">
      <TableHead>
        <Th className="w-16">{t('hour')}</Th>
        {days.map((dayOfWeek) => (
          <DayHeading key={dayOfWeek} dayOfWeek={dayOfWeek} isToday={dayOfWeek === today} />
        ))}
      </TableHead>
      <TableBody>
        {times.map((time) => {
          const end = sharedEnd(lessons.filter((lesson) => lesson.periodStart === time));
          return (
            <TimeRow
              key={time}
              time={time}
              end={end}
              days={days}
              today={isGivenNow(time) ? today : undefined}
              lessonsAt={(dayOfWeek) =>
                lessons
                  .filter((l) => l.periodStart === time && l.dayOfWeek === dayOfWeek)
                  .map((lesson) => (
                    <LessonCard
                      key={lesson.id}
                      lesson={lesson}
                      colour={colours.get(lesson.subject)}
                      detail={detailOf(lesson)}
                      // The margin says when the row ends, unless its lessons do not end together.
                      end={end ? undefined : lesson.periodEnd}
                      onRemove={onRemove && (() => onRemove(lesson))}
                    />
                  ))
              }
            />
          );
        })}
      </TableBody>
    </Table>
  );
}

/** When the lessons of a row end, if they all end together. */
function sharedEnd(lessons: readonly GridLesson[]): string | undefined {
  const ends = new Set(lessons.map((lesson) => lesson.periodEnd));
  return ends.size === 1 ? lessons[0]?.periodEnd : undefined;
}

/** The name of a day; today's is in the colour that acts, and underlined with it. */
function DayHeading({ dayOfWeek, isToday }: { dayOfWeek: number; isToday: boolean }) {
  const { weekdayTitle } = useFormats();
  return (
    <Th
      aria-current={isToday ? 'date' : undefined}
      className={cn(
        'border-b-2 px-3',
        isToday ? 'border-primary font-semibold text-primary' : 'border-transparent',
      )}
    >
      {weekdayTitle(dayOfWeek)}
    </Th>
  );
}

interface TimeRowProps {
  time: string;
  /** When its lessons end, when they end together. */
  end?: string;
  days: readonly number[];
  /** Today, while one of its lessons of today is given: that cell gets the line of the hour. */
  today?: number;
  lessonsAt: (dayOfWeek: number) => ReactNode;
}

/** The lessons that start at the same time, one cell for each day. */
function TimeRow({ time, end, days, today, lessonsAt }: TimeRowProps) {
  const t = useTranslations('schedule');
  return (
    <tr className="align-top">
      <th
        scope="row"
        className="whitespace-nowrap border-t border-hairline px-4 py-3 text-start font-normal tabular-nums text-muted-foreground"
      >
        <span className="block text-foreground">{time}</span>
        {end && (
          <>
            <span className="sr-only"> – </span>
            {end}
          </>
        )}
      </th>
      {days.map((dayOfWeek) => {
        const isNow = dayOfWeek === today;
        return (
          <td
            key={dayOfWeek}
            className={cn(
              'space-y-1 border-t border-hairline px-1 py-1.5',
              isNow && 'border-t-2 border-primary',
            )}
          >
            {isNow && <span className="sr-only">{t('now')}</span>}
            {lessonsAt(dayOfWeek)}
          </td>
        );
      })}
    </tr>
  );
}

interface LessonCardProps {
  lesson: GridLesson;
  colour: string | undefined;
  detail: ReactNode;
  /** When it ends, for a lesson whose row cannot say it. */
  end?: string;
  onRemove?: () => void;
}

/**
 * A lesson in its cell: the subject, then who and where. The hour is in the margin. The tint
 * helps to find a subject in the week and says nothing else: the name is always written.
 */
function LessonCard({ lesson, colour, detail, end, onRemove }: LessonCardProps) {
  const t = useTranslations('schedule');
  const tCommon = useTranslations('common');
  const { list, weekday } = useFormats();
  const { subject, dayOfWeek, periodStart, room } = lesson;
  const about = list([subject, `${weekday(dayOfWeek)} ${periodStart}`]);
  return (
    <div
      className={cn(
        'relative rounded-md border-s-[3px] px-2 py-1.5 leading-5',
        colour,
        onRemove && 'pe-9',
      )}
    >
      <p className="break-words font-semibold">{subject}</p>
      {detail && <p className="break-words">{detail}</p>}
      {room && <p className="break-words">{room}</p>}
      {end && <p className="tabular-nums">{t('until', { time: end })}</p>}
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={tCommon('labelled', { label: tCommon('delete'), value: about })}
          className="absolute end-0.5 top-0.5 inline-flex h-8 w-8 items-center justify-center rounded-sm hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
