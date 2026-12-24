import { DEFAULT_TIME_ZONE } from '@ecole-saas/shared';
import { Injectable } from '@nestjs/common';

import { PrismaService } from '../common/prisma/prisma.service';
import { BulletinPdfService } from './bulletin-pdf.service';
import { refuseCard } from './bulletin-refusals';
import { type BulletinSnapshot, readSnapshot } from './bulletin-snapshot';

/** Turns report cards into a PDF, one page each. */
@Injectable()
export class BulletinPrinterService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly pdf: BulletinPdfService,
  ) {}

  /** Issued cards, from what was stored: the only source of an official document. */
  printIssued(tenantId: string, stored: readonly unknown[]): Promise<Buffer> {
    const cards = stored.map((data) => {
      const card = readSnapshot(data);
      if (!card) throw refuseCard.unreadable();
      return card;
    });
    return this.print(tenantId, cards, false);
  }

  /** Cards as they would be today, marked as not issued. */
  printPreview(tenantId: string, drafts: readonly BulletinSnapshot[]): Promise<Buffer> {
    return this.print(tenantId, drafts, true);
  }

  private async print(
    tenantId: string,
    cards: readonly BulletinSnapshot[],
    isPreview: boolean,
  ): Promise<Buffer> {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { timezone: true },
    });
    return this.pdf.render(
      cards.map(({ student, period, ...card }) => ({
        ...card,
        studentFirstName: student.firstName,
        studentLastName: student.lastName,
        studentClassroom: student.classroom,
        periodName: period.name,
        schoolYear: period.schoolYear,
        timeZone: tenant?.timezone ?? DEFAULT_TIME_ZONE,
        isPreview,
      })),
    );
  }
}
