import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { isoDateIn } from '@ecole-saas/shared';
import { createId } from '@paralleldrive/cuid2';
import { UserRole, type ActivityReport, type Prisma } from '@prisma/client';

import { writtenDay } from '../attendance/classroom/calendar-day';
import { childrenOf, schoolOf } from '../attendance/classroom/school-checks';
import { SchoolFilesService, type UploadSlot } from '../attendance/classroom/school-files.service';
import { waitForTurn } from '../attendance/classroom/turn';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import type { RequestMeta } from '../auth/utils/request-meta.utils';
import { AuditTrailService, describeChanges } from '../common/audit/audit-trail.service';
import { PrismaService } from '../common/prisma/prisma.service';
import type { AnnouncedFile } from '../common/r2/announced-file';
import { findActivity, participantsOf, type ActivityWithReport } from './activity-lookup';
import { ActivityReportNoticesService } from './activity-report-notices.service';
import { ActivityReportPdfService } from './activity-report-pdf.service';
import {
  MAX_PHOTOS,
  type ActivityReportResponseDto,
  type UpsertReportDto,
} from './dto/activity-report.dto';
import { ReportPhotosService } from './photos/report-photos.service';

function reportFolder(tenantId: string, activityId: string): string {
  return `activity-reports/${tenantId}/${activityId}`;
}

function toReportDto(report: ActivityReport): ActivityReportResponseDto {
  const { id, activityId, title, summary, photoUrls, visibleToParent, generatedAt } = report;
  return {
    id,
    activityId,
    title,
    summary,
    photoUrls,
    visibleToParent,
    generatedAt: generatedAt.toISOString(),
  };
}

/**
 * The report of an activity, one at most, printed on demand. A parent reads it
 * once it is shown to parents and if one of their children took part.
 */
@Injectable()
export class ActivityReportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditTrailService,
    private readonly files: SchoolFilesService,
    private readonly notices: ActivityReportNoticesService,
    private readonly photos: ReportPhotosService,
    private readonly pdf: ActivityReportPdfService,
  ) {}

  /** Writes the report, or corrects it: what is left out stays as it is. */
  async upsert(
    activityId: string,
    dto: UpsertReportDto,
    author: AuthenticatedUser,
    meta: RequestMeta,
  ): Promise<ActivityReportResponseDto> {
    const tenantId = schoolOf(author);
    const { report, news } = await this.prisma.$transaction(async (tx) => {
      await waitForTurn(tx, `activity-report:${activityId}`);
      const activity = await findActivity(tx, tenantId, activityId);
      const written = await this.write(tx, activity, dto, author, meta);
      const becomesVisible = written.visibleToParent && !activity.report?.visibleToParent;
      return {
        report: written,
        news: becomesVisible
          ? { name: activity.name, to: await participantsOf(tx, tenantId, activityId) }
          : null,
      };
    });
    if (news) {
      const studentIds = news.to.map(({ studentId }) => studentId);
      const shared = { activityId, name: news.name, title: report.title };
      this.notices.schedule(tenantId, shared, studentIds);
    }
    return toReportDto(report);
  }

  /** Null as long as this activity of the school has nothing this person can read. */
  async get(
    activityId: string,
    user: AuthenticatedUser,
  ): Promise<ActivityReportResponseDto | null> {
    const tenantId = schoolOf(user);
    const { report } = await findActivity(this.prisma, tenantId, activityId);
    if (!report) return null;
    if (user.role === UserRole.PARENT) {
      if (!report.visibleToParent) return null;
      const children = await childrenOf(this.prisma, tenantId, user.id);
      const joined = await this.prisma.activityParticipation.count({
        where: { tenantId, activityId, studentId: { in: children.map(({ id }) => id) } },
      });
      if (joined === 0) return null;
    }
    return toReportDto(report);
  }

  /** The copy of a parent names only their own children, among the number of all. */
  async getPdf(
    activityId: string,
    user: AuthenticatedUser,
  ): Promise<{ pdf: Buffer; name: string }> {
    const tenantId = schoolOf(user);
    const { name, scheduledAt, report } = await findActivity(this.prisma, tenantId, activityId);
    if (!report) {
      throw new NotFoundException({
        code: 'REPORT_NOT_FOUND',
        message: "Cette activité n'a pas encore de rapport.",
      });
    }
    const participants = await participantsOf(this.prisma, tenantId, activityId);
    const named =
      user.role === UserRole.PARENT
        ? await this.namedFor(user.id, report, participants)
        : participants;
    const school = await this.prisma.tenant.findUniqueOrThrow({
      where: { id: tenantId },
      select: { name: true, timezone: true },
    });
    const addresses = report.photoUrls.filter((url) => this.canBeOpened(url, report));
    const photos = await this.photos.read(addresses.slice(0, MAX_PHOTOS));
    const pdf = await this.pdf.render({
      schoolName: school.name,
      activityName: name,
      date: scheduledAt ? writtenDay(isoDateIn(school.timezone, scheduledAt)) : '',
      title: report.title,
      summary: report.summary,
      photos,
      photosLeftOut: addresses.length - photos.length,
      participants: named.map(({ studentName }) => studentName),
      participantCount: participants.length,
    });
    return { pdf, name: `rapport ${name}` };
  }

  async photoUploadUrl(
    activityId: string,
    file: AnnouncedFile,
    user: AuthenticatedUser,
  ): Promise<UploadSlot> {
    const tenantId = schoolOf(user);
    await findActivity(this.prisma, tenantId, activityId);
    return this.files.openPhotoUpload(
      { tenantId, folder: reportFolder(tenantId, activityId) },
      file,
    );
  }

  private async write(
    tx: Prisma.TransactionClient,
    { id: activityId, tenantId, report: stored }: ActivityWithReport,
    dto: UpsertReportDto,
    author: AuthenticatedUser,
    meta: RequestMeta,
  ): Promise<ActivityReport> {
    const content = {
      title: dto.title,
      summary: dto.summary,
      photoUrls: dto.photoUrls ?? stored?.photoUrls ?? [],
      visibleToParent: dto.visibleToParent ?? stored?.visibleToParent ?? true,
    };
    // The stored ones too: some may be from before the rule, and must not outlive a correction.
    this.files.assertUploaded(content.photoUrls, reportFolder(tenantId, activityId));

    const data = { ...content, generatedById: author.id, generatedAt: new Date() };
    if (!stored) {
      return tx.activityReport.create({ data: { id: createId(), tenantId, activityId, ...data } });
    }
    const { fields, values } = describeChanges(stored, content, {
      show: ['visibleToParent'],
      hide: ['title', 'summary', 'photoUrls'],
    });
    if (fields.length > 0) {
      const metadata = { activityId, fields, values };
      const event = { action: 'activity_report.updated', resource: 'activity', metadata };
      await this.audit.record(event, author, meta, tx);
    }
    return tx.activityReport.update({ where: { id: stored.id, tenantId }, data });
  }

  private async namedFor<T extends { studentId: string }>(
    parentUserId: string,
    { tenantId, visibleToParent }: ActivityReport,
    participants: readonly T[],
  ): Promise<T[]> {
    if (!visibleToParent) {
      throw new ForbiddenException({
        code: 'REPORT_NOT_VISIBLE',
        message: "Ce rapport n'est pas encore partagé avec les parents.",
      });
    }
    const children = await childrenOf(this.prisma, tenantId, parentUserId);
    const named = participants.filter(({ studentId }) =>
      children.some(({ id }) => id === studentId),
    );
    if (named.length === 0) {
      throw new ForbiddenException({
        code: 'CHILD_NOT_PARTICIPANT',
        message: "Votre enfant n'a pas participé à cette activité.",
      });
    }
    return named;
  }

  /**
   * The server itself opens the photos it prints, so never an address from
   * elsewhere. Without a public address (`r2://`) there is nothing to open.
   */
  private canBeOpened(url: string, { tenantId, activityId }: ActivityReport): boolean {
    return url.startsWith('http') && this.files.isUploaded(url, reportFolder(tenantId, activityId));
  }
}
