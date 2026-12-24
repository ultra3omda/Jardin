import type { Prisma } from '@prisma/client';

import { fromDateColumn } from '../attendance/classroom/calendar-day';
import type { DailyLogResponseDto } from './dto/journal.dto';

export const WITH_PUPIL = {
  student: { select: { firstName: true, lastName: true } },
} satisfies Prisma.DailyLogEntryInclude;

type EntryWithPupil = Prisma.DailyLogEntryGetPayload<{ include: typeof WITH_PUPIL }>;

export function toDailyLogDto(entry: EntryWithPupil): DailyLogResponseDto {
  return {
    id: entry.id,
    studentId: entry.studentId,
    studentName: `${entry.student.firstName} ${entry.student.lastName}`,
    date: fromDateColumn(entry.date),
    meals: entry.meals,
    nap: entry.nap,
    mood: entry.mood,
    bathroom: entry.bathroom,
    activitiesNote: entry.activitiesNote,
    generalNote: entry.generalNote,
    photoUrl: entry.photoUrl,
    authorId: entry.authorId,
    createdAt: entry.createdAt.toISOString(),
    updatedAt: entry.updatedAt.toISOString(),
  };
}
