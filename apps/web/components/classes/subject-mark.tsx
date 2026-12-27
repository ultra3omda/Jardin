import { BookOpen } from 'lucide-react';

import { cn } from '@/lib/utils';

import { colourOf } from './subject-colours';

interface Props {
  subject: string;
  /** The picture the school chose for it. Without one: the book of all subjects. */
  emoji?: string | null;
}

/**
 * The sign of a subject, on a tint that comes from its name, as in most timetables. The name
 * stands beside it: this is for the eyes.
 */
export function SubjectMark({ subject, emoji }: Props) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-sm leading-none',
        colourOf(subject),
      )}
    >
      {emoji ? emoji : <BookOpen className="h-4 w-4" />}
    </span>
  );
}

/** A subject in a line of text: its sign, then its name. */
export function SubjectName({ subject, emoji }: Props) {
  return (
    <span className="inline-flex items-center gap-2">
      <SubjectMark subject={subject} emoji={emoji} />
      <span className="min-w-0">{subject}</span>
    </span>
  );
}
