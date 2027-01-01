import { missingFromEmployer } from '@ecole-saas/shared';
import { Injectable } from '@nestjs/common';
import { createId } from '@paralleldrive/cuid2';
import type { Prisma } from '@prisma/client';

import { schoolOf } from '../../attendance/classroom/school-checks';
import { waitForTurn } from '../../attendance/classroom/turn';
import type { AuthenticatedUser } from '../../auth/decorators/current-user.decorator';
import { AuditTrailService, describeChanges } from '../../common/audit/audit-trail.service';
import { PrismaService } from '../../common/prisma/prisma.service';
import { assertHrAdmin, type HrAuthor } from '../hr-access';
import type { EmployerProfileDto, UpdateEmployerProfileDto } from './employer-profile.dto';

const PROFILE = {
  legalName: true,
  legalRepresentative: true,
  cnssNumber: true,
  cnssOperationCode: true,
  workAccidentRate: true,
  weeklyHours: true,
  sectorAgreement: true,
  owesTrainingTax: true,
  owesHousingFund: true,
  payDay: true,
} satisfies Prisma.EmployerProfileSelect;

type Profile = Prisma.EmployerProfileGetPayload<{ select: typeof PROFILE }>;
type Db = Pick<Prisma.TransactionClient, 'tenant'>;

const FIELDS = Object.keys(PROFILE) as (keyof Profile)[];
const BLANK = Object.fromEntries(FIELDS.map((field) => [field, null])) as Profile;

/** The school as an employer. How to reach it and its tax id are kept with its contact details. */
@Injectable()
export class EmployerProfileService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditTrailService,
  ) {}

  read(user: AuthenticatedUser): Promise<EmployerProfileDto> {
    assertHrAdmin(user);
    return this.find(this.prisma, schoolOf(user));
  }

  update(
    changes: UpdateEmployerProfileDto,
    { actor, meta }: HrAuthor,
  ): Promise<EmployerProfileDto> {
    assertHrAdmin(actor);
    const tenantId = schoolOf(actor);
    return this.prisma.$transaction(async (tx) => {
      await waitForTurn(tx, `employer:${tenantId}`);
      const before = await this.find(tx, tenantId);
      const changed = describeChanges<Profile>(before, changes, { show: FIELDS });
      if (changed.fields.length === 0) return before;

      await tx.employerProfile.upsert({
        where: { tenantId },
        create: { id: createId(), tenantId, ...changes },
        update: changes,
      });
      await this.audit.record(
        { action: 'employer.updated', resource: 'employer', metadata: { ...changed } },
        actor,
        meta,
        tx,
      );
      return this.find(tx, tenantId);
    });
  }

  private async find(db: Db, tenantId: string): Promise<EmployerProfileDto> {
    const { address, employerProfile } = await db.tenant.findUniqueOrThrow({
      where: { id: tenantId },
      select: { address: true, employerProfile: { select: PROFILE } },
    });
    const profile = employerProfile ?? BLANK;
    return { ...profile, missing: missingFromEmployer({ ...profile, address }) };
  }
}
