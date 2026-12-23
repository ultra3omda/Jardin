import { Injectable } from '@nestjs/common';
import { UserRole } from '@prisma/client';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import type { RequestMeta } from '../auth/utils/request-meta.utils';
import { PrismaService } from '../common/prisma/prisma.service';
import { classInTerm, pupilsOfClass } from '../evaluations/class-in-term';
import { schoolOf } from '../evaluations/gradebook-access';
import { BulletinDraftsService } from './bulletin-drafts.service';
import { BulletinIssuerService, type IssueOutcome } from './bulletin-issuer.service';
import { BulletinPrinterService } from './bulletin-printer.service';
import { refuseCard } from './bulletin-refusals';
import { type BulletinSnapshot, hasSameResults, readSnapshot } from './bulletin-snapshot';
import {
  CardStatus,
  type ClassBulletinsDto,
  type ClassIssueResultDto,
  type GenerateClassBulletinsDto,
  type PupilCardDto,
} from './dto/class-bulletins.dto';

const hasGrades = ({ subjects }: BulletinSnapshot): boolean => subjects.length > 0;

function statusOf(issued: { data: unknown } | undefined, draft: BulletinSnapshot): CardStatus {
  if (!issued) return hasGrades(draft) ? CardStatus.READY : CardStatus.NO_GRADES;
  return hasSameResults(issued.data, draft) ? CardStatus.ISSUED : CardStatus.OUTDATED;
}

/** The report cards of a class for one term. */
@Injectable()
export class ClassBulletinsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly drafts: BulletinDraftsService,
    private readonly issuer: BulletinIssuerService,
    private readonly printer: BulletinPrinterService,
  ) {}

  /** The class for a term, the current one by default, and where the card of each pupil stands. */
  async overview(
    user: AuthenticatedUser,
    classId: string,
    gradePeriodId?: string,
  ): Promise<ClassBulletinsDto> {
    const tenantId = schoolOf(user);
    const { klass, periods, period } = await classInTerm(
      this.prisma,
      tenantId,
      classId,
      gradePeriodId,
    );
    return {
      classId,
      className: klass.name,
      schoolYear: klass.schoolYear,
      periods,
      period,
      canIssue: user.role === UserRole.SCHOOL_ADMIN,
      pupils: period ? await this.standing(tenantId, classId, period.id) : [],
    };
  }

  /**
   * SCHOOL_ADMIN — issues the cards of a class: those still missing, or the ones
   * named. A card already handed out is replaced only when it is named.
   */
  async issueAll(
    { classId, gradePeriodId, studentIds }: GenerateClassBulletinsDto,
    user: AuthenticatedUser,
    meta: RequestMeta = {},
  ): Promise<ClassIssueResultDto> {
    const tenantId = schoolOf(user);
    await classInTerm(this.prisma, tenantId, classId, gradePeriodId);
    const { drafts, issued } = await this.cardsOf(tenantId, classId, gradePeriodId);
    const wanted = [...drafts.values()].filter(({ student }) =>
      studentIds ? studentIds.includes(student.id) : !issued.has(student.id),
    );
    const cards = await this.issuer.issue(wanted.filter(hasGrades), user, meta);
    const count = (outcome: IssueOutcome) =>
      cards.filter((card) => card.outcome === outcome).length;
    return {
      issued: count('issued'),
      reissued: count('reissued'),
      unchanged: count('unchanged'),
      skipped: [
        ...wanted
          .filter((draft) => !hasGrades(draft))
          .map(({ student }) => ({ studentId: student.id, code: 'NO_GRADES_IN_PERIOD' })),
        ...(studentIds ?? [])
          .filter((id) => !drafts.has(id))
          .map((studentId) => ({ studentId, code: 'STUDENT_NOT_IN_CLASS' })),
      ],
    };
  }

  /** Every issued card of the class in one file, to print them together. */
  async print(user: AuthenticatedUser, classId: string, gradePeriodId: string): Promise<Buffer> {
    const tenantId = schoolOf(user);
    await classInTerm(this.prisma, tenantId, classId, gradePeriodId);
    const pupils = await pupilsOfClass(this.prisma, tenantId, classId, { gradePeriodId });
    const issued = await this.issuedTo(tenantId, pupils, gradePeriodId);
    const inOrder = pupils.flatMap(({ id }) => issued.get(id)?.data ?? []);
    if (inOrder.length === 0) throw refuseCard.notIssued();
    return this.printer.printIssued(tenantId, inOrder);
  }

  private async standing(
    tenantId: string,
    classId: string,
    gradePeriodId: string,
  ): Promise<PupilCardDto[]> {
    const { pupils, drafts, issued } = await this.cardsOf(tenantId, classId, gradePeriodId);
    return pupils.flatMap(({ id, ...pupil }) => {
      const draft = drafts.get(id);
      if (!draft) return [];
      const card = issued.get(id);
      return {
        studentId: id,
        ...pupil,
        status: statusOf(card, draft),
        average: draft.overallAverage,
        issuedAverage: readSnapshot(card?.data)?.overallAverage ?? null,
        generatedAt: card?.generatedAt.toISOString() ?? null,
      };
    });
  }

  /** What was issued to the pupils of the class, next to what the gradebook says today. */
  private async cardsOf(tenantId: string, classId: string, gradePeriodId: string) {
    const pupils = await pupilsOfClass(this.prisma, tenantId, classId, { gradePeriodId });
    const [drafts, issued] = await Promise.all([
      this.drafts.forPupils(
        tenantId,
        gradePeriodId,
        pupils.map(({ id }) => id),
      ),
      this.issuedTo(tenantId, pupils, gradePeriodId),
    ]);
    return { pupils, drafts: new Map(drafts.map((d) => [d.student.id, d])), issued };
  }

  private async issuedTo(
    tenantId: string,
    pupils: readonly { id: string }[],
    gradePeriodId: string,
  ) {
    const cards = await this.prisma.bulletin.findMany({
      where: { tenantId, gradePeriodId, studentId: { in: pupils.map(({ id }) => id) } },
      select: { studentId: true, data: true, generatedAt: true },
    });
    return new Map(cards.map((card) => [card.studentId, card]));
  }
}
