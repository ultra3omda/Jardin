import { Trash2 } from 'lucide-react';
import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

export const DAYS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
const WORKING_DAYS = 5;

const SUBJECT_COLORS: Record<string, string> = {
  Mathématiques: 'bg-blue-100 text-blue-800 border-blue-200',
  Français: 'bg-green-100 text-green-800 border-green-200',
  Sciences: 'bg-purple-100 text-purple-800 border-purple-200',
  'Sciences Naturelles': 'bg-purple-100 text-purple-800 border-purple-200',
  'Histoire-Géographie': 'bg-yellow-100 text-yellow-800 border-yellow-200',
  'Histoire-Géo': 'bg-yellow-100 text-yellow-800 border-yellow-200',
  'Éducation Physique': 'bg-red-100 text-red-800 border-red-200',
  'Arts Plastiques': 'bg-pink-100 text-pink-800 border-pink-200',
  Musique: 'bg-indigo-100 text-indigo-800 border-indigo-200',
};
const OTHER_SUBJECT = 'bg-slate-100 text-slate-700 border-slate-200';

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

/** `lundi`, for a sentence. */
export const dayOf = ({ dayOfWeek }: Pick<GridLesson, 'dayOfWeek'>): string =>
  (DAYS[dayOfWeek - 1] ?? '').toLowerCase();

/**
 * The lessons of a week. There is a row for each time a lesson starts, so none is left out
 * whatever the hours of the school; Saturday and Sunday show when something is taught then;
 * lessons that start together share a cell.
 */
export function TimetableGrid<T extends GridLesson>({ lessons, detailOf, onRemove }: Props<T>) {
  const times = [...new Set(lessons.map((lesson) => lesson.periodStart))].sort();
  const lastDay = Math.max(WORKING_DAYS, ...lessons.map((lesson) => lesson.dayOfWeek));
  const days = DAYS.slice(0, lastDay).map((name, index) => ({ name, dayOfWeek: index + 1 }));

  return (
    <div className="overflow-x-auto rounded-lg border bg-card">
      <table className="w-full min-w-[40rem] text-xs" aria-label="Emploi du temps">
        <thead>
          <tr className="border-b bg-muted/50 text-muted-foreground">
            <th scope="col" className="w-16 px-3 py-3 text-start font-semibold">
              Heure
            </th>
            {days.map((day) => (
              <th key={day.dayOfWeek} scope="col" className="px-2 py-3 text-start font-semibold">
                {day.name}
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
              {days.map(({ dayOfWeek }) => (
                <td key={dayOfWeek} className="space-y-1 px-1 py-1.5">
                  {lessons
                    .filter((l) => l.periodStart === time && l.dayOfWeek === dayOfWeek)
                    .map((lesson) => (
                      <LessonCard
                        key={lesson.id}
                        lesson={lesson}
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
  detail: ReactNode;
  onRemove?: () => void;
}

function LessonCard({ lesson, detail, onRemove }: LessonCardProps) {
  const { subject, periodStart, periodEnd, room } = lesson;
  return (
    <div
      className={cn(
        'relative rounded-md border px-2 py-1.5',
        SUBJECT_COLORS[subject] ?? OTHER_SUBJECT,
        onRemove && 'pe-8',
      )}
    >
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
          aria-label={`Supprimer ${subject}, ${dayOf(lesson)} ${periodStart}`}
          className="absolute end-0.5 top-0.5 inline-flex h-7 w-7 items-center justify-center rounded hover:bg-background/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
