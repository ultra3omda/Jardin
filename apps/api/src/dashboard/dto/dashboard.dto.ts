import { ApiProperty } from '@nestjs/swagger';
import { AttendanceStatus } from '@prisma/client';

const NOT_FOR_THIS_ROLE = 'null when the role cannot open what it counts';

export class RecentGradeDto {
  @ApiProperty() studentName!: string;
  @ApiProperty() subject!: string;
  @ApiProperty() score!: number;
  @ApiProperty() maxScore!: number;
  @ApiProperty({ example: '23/12/2026' }) date!: string;
}

export class AnnouncementBriefDto {
  @ApiProperty() title!: string;
  @ApiProperty({ example: '23/12/2026' }) date!: string;
}

const AWAY = [AttendanceStatus.ABSENT, AttendanceStatus.LATE, AttendanceStatus.EXCUSED] as const;

export class AbsentStudentDto {
  @ApiProperty() name!: string;
  @ApiProperty({ type: String, nullable: true }) className!: string | null;
  @ApiProperty({ enum: AWAY }) status!: (typeof AWAY)[number];
}

/** Each is null as long as nobody was marked: zero would mean that nobody came. */
export class RegisterCountsDto {
  @ApiProperty({ type: Number, nullable: true }) present!: number | null;
  @ApiProperty({ type: Number, nullable: true }) absent!: number | null;
  @ApiProperty({ type: Number, nullable: true }) late!: number | null;
  @ApiProperty({ type: Number, nullable: true }) excused!: number | null;
}

/** The first screen of each role, about the people that role is in charge of. */
export class DashboardOverviewDto {
  @ApiProperty({
    type: String,
    nullable: true,
    example: '2026-12-23',
    description: 'The day it is at the school: every figure "of today" is about that day',
  })
  today!: string | null;

  @ApiProperty({ description: 'Pupils of today: neither those who left nor the archived ones' })
  totalStudents!: number;

  @ApiProperty({ description: 'Classes of the current school year' })
  classesCount!: number;

  @ApiProperty({ description: 'False as long as nobody was marked today' })
  attendanceTaken!: boolean;

  @ApiProperty({ description: 'How many classes have somebody marked today' })
  classesMarked!: number;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'Pupils marked present or late today: a late pupil is at school',
  })
  presentToday!: number | null;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'Share of the pupils marked today who are at school, in percent',
  })
  attendanceRate!: number | null;

  @ApiProperty({ type: RegisterCountsDto })
  todayAttendance!: RegisterCountsDto;

  @ApiProperty({ type: [AbsentStudentDto], description: 'The first ones, not all of them' })
  absentStudents!: AbsentStudentDto[];

  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'Weighed average out of 20 of the current term; null for families',
  })
  averageGrade!: number | null;

  @ApiProperty({ type: String, nullable: true, description: 'The term of the average' })
  averageTerm!: string | null;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'Grades received in the last 14 days, for a parent',
  })
  newGrades!: number | null;

  @ApiProperty({ type: [RecentGradeDto] })
  recentGrades!: RecentGradeDto[];

  @ApiProperty({
    type: Number,
    nullable: true,
    description: `Invoices with something left to pay; ${NOT_FOR_THIS_ROLE}`,
  })
  pendingPayments!: number | null;

  @ApiProperty({ type: Number, nullable: true, description: 'What is left to pay on them, in TND' })
  amountDue!: number | null;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'Those of them that are past their due day',
  })
  overduePayments!: number | null;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'What is left to pay on those, in TND',
  })
  overdueAmount!: number | null;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: `Journal entries of today; ${NOT_FOR_THIS_ROLE}, or in a school without nursery`,
  })
  journalToday!: number | null;

  @ApiProperty({ type: Number, nullable: true, description: 'Those of them that hold a photo' })
  photosToday!: number | null;

  @ApiProperty({ type: Number, nullable: true, description: 'Activities planned today' })
  activitiesToday!: number | null;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'Tests of a teacher, already given, where a pupil has no grade yet',
  })
  evalsToGrade!: number | null;

  @ApiProperty({ type: Number, nullable: true, description: 'Lessons of a teacher today' })
  todayLessons!: number | null;

  @ApiProperty({ type: Number, nullable: true, description: 'Meals booked today, for the staff' })
  canteenToday!: number | null;

  @ApiProperty({ type: Number, nullable: true, description: 'Bus lines in service, for the staff' })
  busesActive!: number | null;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'Visits to the infirmary today, for the staff',
  })
  infirmaryToday!: number | null;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: `Contracts whose trial period or term ends within 30 days; ${NOT_FOR_THIS_ROLE}`,
  })
  contractsDue!: number | null;

  @ApiProperty({ type: [AnnouncementBriefDto] })
  announcements!: AnnouncementBriefDto[];
}
