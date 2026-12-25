import { Injectable } from '@nestjs/common';
import { type Bulletin, UserRole } from '@prisma/client';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import type { RequestMeta } from '../auth/utils/request-meta.utils';
import { PrismaService } from '../common/prisma/prisma.service';
import { schoolOf } from '../evaluations/gradebook-access';
import { refuse } from '../evaluations/gradebook-refusals';
import { BulletinDraftsService } from './bulletin-drafts.service';
import { BulletinIssuerService } from './bulletin-issuer.service';
import { BulletinPrinterService } from './bulletin-printer.service';
import { refuseCard } from './bulletin-refusals';
import { type BulletinSnapshot, cardFileName, readSnapshot } from './bulletin-snapshot';
import type {
  BulletinResponseDto,
  ChildBulletinsDto,
  GenerateBulletinDto,
} from './dto/bulletin.dto';

const toResponse = (bulletin: Bulletin): BulletinResponseDto => ({
  id: bulletin.id,
  studentId: bulletin.studentId,
  gradePeriodId: bulletin.gradePeriodId,
  generatedAt: bulletin.generatedAt,
  generatedById: bulletin.generatedById,
  pdfUrl: bulletin.pdfUrl,
});

const named = (card: BulletinSnapshot, pdf: Buffer) => ({ pdf, name: cardFileName(card) });

/** The report card of one pupil. */
@Injectable()
export class BulletinsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly drafts: BulletinDraftsService,
    private readonly issuer: BulletinIssuerService,
    private readonly printer: BulletinPrinterService,
  ) {}

  /** SCHOOL_ADMIN — issues the card, or issues it again after a correction, and prints it. */
  async generate(
    { studentId, gradePeriodId }: GenerateBulletinDto,
    user: AuthenticatedUser,
    meta: RequestMeta = {},
  ): Promise<{ bulletin: BulletinResponseDto; pdf: Buffer }> {
    const tenantId = schoolOf(user);
    const [draft] = await this.drafts.forPupils(tenantId, gradePeriodId, [studentId]);
    if (!draft) throw refuse.studentNotFound();
    if (draft.subjects.length === 0) throw refuseCard.noGrades();

    const [issued] = await this.issuer.issue([draft], user, meta);
    if (!issued) throw refuseCard.notIssued();
    return {
      bulletin: toResponse(issued.bulletin),
      pdf: await this.printer.printIssued(tenantId, [issued.bulletin.data]),
    };
  }

  /**
   * The card as it was issued, for everyone. Before that, families and staff are
   * told that it is not available; the direction and teachers get a preview.
   */
  async getPdf(
    { studentId, gradePeriodId }: GenerateBulletinDto,
    user: AuthenticatedUser,
  ): Promise<{ pdf: Buffer; name: string }> {
    const tenantId = schoolOf(user);
    await this.ensureMayRead(user, studentId);
    const issued = await this.prisma.bulletin.findFirst({
      where: { tenantId, studentId, gradePeriodId },
      select: { data: true },
    });
    const card = issued && readSnapshot(issued.data);
    if (issued && !card) throw refuseCard.unreadable();
    if (card) return named(card, await this.printer.printIssued(tenantId, [card]));

    if (user.role !== UserRole.SCHOOL_ADMIN && user.role !== UserRole.TEACHER) {
      throw refuseCard.notIssued();
    }
    const [draft] = await this.drafts.forPupils(tenantId, gradePeriodId, [studentId]);
    if (!draft) throw refuse.studentNotFound();
    return named(draft, await this.printer.printPreview(tenantId, [draft]));
  }

  /** When and by whom the card was issued. Without one, the answer is the same as for the PDF. */
  async getLatest(
    studentId: string,
    gradePeriodId: string,
    user: AuthenticatedUser,
  ): Promise<BulletinResponseDto> {
    const tenantId = schoolOf(user);
    await this.ensureMayRead(user, studentId);
    const issued = await this.prisma.bulletin.findFirst({
      where: { tenantId, studentId, gradePeriodId },
    });
    if (!issued) throw refuseCard.notIssued();
    return toResponse(issued);
  }

  /** PARENT — each of their children with the cards the school has issued, latest term first. */
  async listForMyChildren(user: AuthenticatedUser): Promise<ChildBulletinsDto[]> {
    const tenantId = schoolOf(user);
    const links = await this.prisma.parentStudent.findMany({
      where: { tenantId, parentUserId: user.id, student: { deletedAt: null } },
      select: {
        student: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            classroom: true,
            class: { select: { name: true } },
            bulletins: {
              select: {
                gradePeriodId: true,
                generatedAt: true,
                data: true,
                gradePeriod: { select: { name: true, schoolYear: true } },
              },
              orderBy: { gradePeriod: { startDate: 'desc' } },
            },
          },
        },
      },
      orderBy: { student: { firstName: 'asc' } },
    });
    return links.map(({ student }) => ({
      studentId: student.id,
      studentName: `${student.firstName} ${student.lastName}`,
      className: student.class?.name ?? student.classroom,
      bulletins: student.bulletins.map(({ gradePeriod, data, ...issued }) => ({
        gradePeriodId: issued.gradePeriodId,
        gradePeriodName: gradePeriod.name,
        schoolYear: gradePeriod.schoolYear,
        className: readSnapshot(data)?.student.classroom ?? null,
        generatedAt: issued.generatedAt.toISOString(),
      })),
    }));
  }

  /** A parent only reads the cards of their own children. */
  private async ensureMayRead(user: AuthenticatedUser, studentId: string): Promise<void> {
    if (user.role !== UserRole.PARENT) return;
    const link = await this.prisma.parentStudent.findFirst({
      where: {
        tenantId: schoolOf(user),
        parentUserId: user.id,
        studentId,
        student: { deletedAt: null },
      },
      select: { id: true },
    });
    if (!link) throw refuseCard.notYourChild();
  }
}
