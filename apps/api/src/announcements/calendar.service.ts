import { isoDateIn, schoolYearFrom, schoolYearOf } from '@ecole-saas/shared';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createId } from '@paralleldrive/cuid2';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import type { RequestMeta } from '../auth/utils/request-meta.utils';
import { schoolYearToday } from '../classes/class-lookup';
import { AuditTrailService } from '../common/audit/audit-trail.service';
import { PrismaService } from '../common/prisma/prisma.service';
import { R2Service } from '../common/r2/r2.service';
import { CreateEventDto } from './dto/calendar.dto';

const ATTACHMENT_TTL_S = 300;

const END_BEFORE_START = {
  code: 'END_BEFORE_START',
  message: 'La date de fin ne peut pas être avant la date de début.',
};
const EVENT_NOT_FOUND = {
  code: 'EVENT_NOT_FOUND',
  message: "Cet événement n'existe plus : il a peut-être déjà été supprimé.",
};

const ONLY_PDF = {
  code: 'ATTACHMENT_MUST_BE_PDF',
  message: 'Seuls les fichiers PDF sont acceptés.',
};
/** The words of `R2Service` when there is no storage at all. */
const NO_STORAGE = {
  code: 'R2_NOT_CONFIGURED',
  message: "L'envoi de fichiers n'est pas disponible pour le moment.",
};

/** Days are stored without an hour: they read the same in universal time. */
const dayOf = (date: Date): string => isoDateIn('UTC', date);

const MONTHS = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0'));

/** The day a school year begins, asked to the shared calendar rather than written again here. */
function firstDayOf(schoolYear: string): Date {
  const monthsIn = MONTHS.map((month) => `${schoolYear.slice(0, 4)}-${month}-01`);
  return new Date(monthsIn.find((day) => schoolYearOf(day) === schoolYear)!);
}

/**
 * G8 — Calendrier scolaire (vacances, jours fériés, événements) + pièces
 * jointes PDF pour les circulaires.
 */
@Injectable()
export class CalendarService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly r2: R2Service,
    private readonly config: ConfigService,
    private readonly auditTrail: AuditTrailService,
  ) {}

  /** The events of a school year, the one in progress unless another is asked for. */
  async list(tenantId: string, schoolYear?: string) {
    const year = schoolYear ?? (await schoolYearToday(this.prisma, tenantId));
    const events = await this.prisma.schoolCalendarEvent.findMany({
      // By their days: some were stored under the year that was on the screen.
      where: {
        tenantId,
        deletedAt: null,
        startDate: { lt: firstDayOf(schoolYearFrom(year, 1)) },
        endDate: { gte: firstDayOf(year) },
      },
      orderBy: [{ startDate: 'asc' }, { id: 'asc' }],
    });
    return events.map((event) => ({ ...event, schoolYear: schoolYearOf(dayOf(event.startDate)) }));
  }

  create(tenantId: string, dto: CreateEventDto) {
    if (dto.endDate < dto.startDate) throw new BadRequestException(END_BEFORE_START);
    return this.prisma.schoolCalendarEvent.create({
      data: {
        id: createId(),
        tenantId,
        title: dto.title,
        type: dto.type,
        startDate: new Date(dto.startDate),
        endDate: new Date(dto.endDate),
        schoolYear: schoolYearOf(dto.startDate),
        notes: dto.notes ?? null,
      },
    });
  }

  async remove(id: string, user: AuthenticatedUser, meta: RequestMeta) {
    const removed = await this.prisma.schoolCalendarEvent.findFirst({
      where: { id, tenantId: user.tenantId!, deletedAt: null },
    });
    if (!removed) throw new NotFoundException(EVENT_NOT_FOUND);
    await this.prisma.$transaction(async (tx) => {
      await tx.schoolCalendarEvent.update({ where: { id }, data: { deletedAt: new Date() } });
      const metadata = {
        eventId: id,
        title: removed.title,
        startDate: dayOf(removed.startDate),
        endDate: dayOf(removed.endDate),
      };
      const event = { action: 'calendar_event.deleted', resource: 'calendar_event', metadata };
      await this.auditTrail.record(event, user, meta, tx);
    });
  }

  /** URL signée pour joindre un PDF de circulaire. */
  async attachmentUploadUrl(tenantId: string, contentType: string) {
    if (contentType !== 'application/pdf') {
      throw new BadRequestException(ONLY_PDF);
    }
    const publicUrl = this.config.get<string>('r2.publicUrl');
    // Without a public address the document could be sent, but never opened.
    if (!publicUrl) throw new ServiceUnavailableException(NO_STORAGE);
    const bucket = this.config.get<string>('r2.tenantAssetsBucket', 'ecole-saas-tenant-assets');
    const key = `circulars/${tenantId}/${createId()}.pdf`;
    const uploadUrl = await this.r2.signedPutUrl(key, contentType, ATTACHMENT_TTL_S, bucket);
    return { uploadUrl, finalUrl: `${publicUrl}/${key}`, expiresIn: ATTACHMENT_TTL_S };
  }
}
