import { CalendarDays, ClipboardCheck, PencilLine, type LucideIcon } from 'lucide-react';

import { useAuthStore } from '@/lib/auth/use-auth-store';
import { onClass } from '@/lib/school/use-asked-class';
import { useIsKindergarten } from '@/lib/school/use-is-kindergarten';

export interface ClassTask {
  /** Its words, in `classes.daily`. */
  name: 'rollCall' | 'marks' | 'timetable';
  href: string;
  icon: LucideIcon;
}

/** What a person does every day for one class of the year in progress, and where. */
export function useClassTasks(classId: string): ClassTask[] {
  const role = useAuthStore((s) => s.user?.role);
  const isNursery = useIsKindergarten();
  const isDirection = role === 'SCHOOL_ADMIN';
  if (!isDirection && role !== 'TEACHER') return [];
  const rollCall: ClassTask = {
    name: 'rollCall',
    href: onClass('/absences', classId),
    icon: ClipboardCheck,
  };
  const marks: ClassTask = {
    name: 'marks',
    href: `/classes/${classId}/grades`,
    icon: PencilLine,
  };
  const timetable: ClassTask = {
    name: 'timetable',
    href: onClass('/schedule', classId),
    icon: CalendarDays,
  };
  return [
    rollCall,
    // A nursery gives no marks.
    ...(isNursery ? [] : [marks]),
    // A teacher reads their own week on that page, not the one of a class.
    ...(isDirection ? [timetable] : []),
  ];
}
