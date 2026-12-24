import { namedRefusal } from '@ecole-saas/shared';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { createId } from '@paralleldrive/cuid2';
import { AttendanceStatus, UserRole } from '@prisma/client';

import { toDateColumn } from '../attendance/classroom/calendar-day';
import { childrenOf, schoolOf } from '../attendance/classroom/school-checks';
import { todayAt } from '../attendance/classroom/school-clock';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import type { RequestMeta } from '../auth/utils/request-meta.utils';
import { AuditTrailService } from '../common/audit/audit-trail.service';
import { PrismaService } from '../common/prisma/prisma.service';
import { findActivity, participantsOf, type ActivityWithReport } from './activity-lookup';
import { ActivityReportNoticesService } from './activity-report-notices.service';
import type {
  AddParticipationDto,
  FillFromAttendanceQueryDto,
  FillParticipationsResponseDto,
  ParticipationResponseDto,
} from './dto/activity.dto';

/** Who takes part in an activity: pupils added one by one, or those of a roll call. */
@Injectable()
export class ParticipationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditTrailService,
    private readonly reportNotices: ActivityReportNoticesService,
  ) {}

  /** A parent only learns about their own children. */
  async list(activityId: string, user: AuthenticatedUser): Promise<ParticipationResponseDto[]> {
    const tenantId = schoolOf(user);
    await findActivity(this.prisma, tenantId, activityId);
    const participants = await participantsOf(this.prisma, tenantId, activityId);
    if (user.role !== UserRole.PARENT) return participants;
    const children = await childrenOf(this.prisma, tenantId, user.id);
    return participants.filter(({ studentId }) => children.some(({ id }) => id === studentId));
  }

  async add(
    activityId: string,
    { studentId }: AddParticipationDto,
    user: AuthenticatedUser,
    meta: RequestMeta,
  ): Promise<ParticipationResponseDto> {
    const tenantId = schoolOf(user);
    const activity = await findActivity(this.prisma, tenantId, activityId);
    const student = await this.prisma.student.findFirst({
      where: { id: studentId, tenantId, deletedAt: null },
      select: { firstName: true, lastName: true },
    });
    if (!student) {
      throw new NotFoundException({
        code: 'STUDENT_NOT_FOUND',
        message: "Cet élève est introuvable ou a quitté l'école.",
      });
    }
    const id = createId();
    const { count } = await this.prisma.activityParticipation.createMany({
      data: [{ id, tenantId, activityId, studentId }],
      skipDuplicates: true,
    });
    if (count === 0) {
      throw new BadRequestException({
        code: 'PARTICIPATION_ALREADY_EXISTS',
        message: 'Cet élève est déjà inscrit à cette activité.',
      });
    }
    await this.welcome(activity, [studentId], user, meta);
    return { id, studentId, studentName: `${student.firstName} ${student.lastName}` };
  }

  /**
   * Adds the pupils who came to class that day, those who came late included.
   * Doing it again adds nobody twice; anyone can still be taken off afterwards.
   */
  async fillFromAttendance(
    activityId: string,
    { date }: FillFromAttendanceQueryDto,
    user: AuthenticatedUser,
    meta: RequestMeta,
  ): Promise<FillParticipationsResponseDto> {
    const tenantId = schoolOf(user);
    const activity = await findActivity(this.prisma, tenantId, activityId);
    if (!activity.classId || activity.class?.deletedAt) {
      throw new BadRequestException({
        code: 'ACTIVITY_HAS_NO_CLASS',
        message: "Rattachez d'abord une classe à cette activité.",
      });
    }
    const day = date ?? (await todayAt(this.prisma, tenantId));
    const rollCall = await this.rollCallOf(tenantId, activity.classId, day);
    const came = (status: AttendanceStatus) =>
      rollCall.filter((line) => line.status === status && line.student.deletedAt === null);
    const [present, late] = [came(AttendanceStatus.PRESENT), came(AttendanceStatus.LATE)];

    const already = await participantsOf(this.prisma, tenantId, activityId);
    const enrolled = new Set(already.map(({ studentId }) => studentId));
    const newcomers = [...present, ...late]
      .map(({ studentId }) => studentId)
      .filter((studentId) => !enrolled.has(studentId));
    const { count: added } = await this.prisma.activityParticipation.createMany({
      data: newcomers.map((studentId) => ({ id: createId(), tenantId, activityId, studentId })),
      skipDuplicates: true,
    });
    await this.welcome(activity, newcomers, user, meta);

    const items = await participantsOf(this.prisma, tenantId, activityId);
    return { items, total: items.length, present: present.length, late: late.length, added };
  }

  async remove(
    activityId: string,
    studentId: string,
    user: AuthenticatedUser,
    meta: RequestMeta,
  ): Promise<void> {
    const tenantId = schoolOf(user);
    const { count } = await this.prisma.activityParticipation.deleteMany({
      where: { tenantId, activityId, studentId },
    });
    if (count === 0) {
      throw new NotFoundException({
        code: 'PARTICIPATION_NOT_FOUND',
        message: "Cet élève n'est pas inscrit à cette activité.",
      });
    }
    const metadata = { activityId, studentIds: [studentId] };
    const event = { action: 'activity.participants_removed', resource: 'activity', metadata };
    await this.audit.record(event, user, meta);
  }

  private async rollCallOf(tenantId: string, classId: string, day: string) {
    const lines = await this.prisma.attendance.findMany({
      where: { tenantId, classId, date: toDateColumn(day) },
      select: { studentId: true, status: true, student: { select: { deletedAt: true } } },
    });
    if (lines.length === 0) {
      throw new BadRequestException({
        code: 'ROLL_CALL_NOT_TAKEN',
        message: namedRefusal('fr', 'ROLL_CALL_NOT_TAKEN', { date: day }),
        date: day,
      });
    }
    return lines;
  }

  /** Those who join once the report is out have not been told about it. */
  private async welcome(
    { id: activityId, tenantId, name, report }: ActivityWithReport,
    studentIds: string[],
    user: AuthenticatedUser,
    meta: RequestMeta,
  ): Promise<void> {
    if (studentIds.length === 0) return;
    const metadata = { activityId, studentIds };
    const event = { action: 'activity.participants_added', resource: 'activity', metadata };
    await this.audit.record(event, user, meta);
    if (report?.visibleToParent) {
      this.reportNotices.schedule(tenantId, { activityId, name, title: report.title }, studentIds);
    }
  }
}
