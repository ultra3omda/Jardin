import type { Attendance } from '@prisma/client';

import { fromDateColumn } from './classroom/calendar-day';
import type { AttendanceResponseDto } from './dto/attendance.dto';

export function toAttendanceDto(line: Attendance): AttendanceResponseDto {
  const { id, studentId, classId, date, status, notes, recordedById } = line;
  return { id, studentId, classId, date: fromDateColumn(date), status, notes, recordedById };
}
