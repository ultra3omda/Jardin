import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';

import { schoolOf } from '../../attendance/classroom/school-checks';
import type { AuthenticatedUser } from '../../auth/decorators/current-user.decorator';
import type { RequestMeta } from '../../auth/utils/request-meta.utils';
import { AuditTrailService, describeChanges } from '../../common/audit/audit-trail.service';
import { PrismaService } from '../../common/prisma/prisma.service';
import type { SchoolContactDto, UpdateSchoolContactDto } from './school-contact.dto';

const CONTACT = {
  address: true,
  phone: true,
  contactEmail: true,
  taxId: true,
} satisfies Prisma.TenantSelect;

/** What the direction says of its school, for the papers it gives to families. */
@Injectable()
export class SchoolContactService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditTrailService,
  ) {}

  read(user: AuthenticatedUser): Promise<SchoolContactDto> {
    return this.prisma.tenant.findUniqueOrThrow({
      where: { id: schoolOf(user) },
      select: CONTACT,
    });
  }

  update(
    user: AuthenticatedUser,
    { address, phone, contactEmail, taxId }: UpdateSchoolContactDto,
    meta: RequestMeta,
  ): Promise<SchoolContactDto> {
    const where = { id: schoolOf(user) };
    const data = { address, phone, contactEmail, taxId };
    return this.prisma.$transaction(async (tx) => {
      const before = await tx.tenant.findUniqueOrThrow({ where, select: CONTACT });
      const after = await tx.tenant.update({ where, data, select: CONTACT });
      const changes = describeChanges(before, after, {
        show: ['address', 'phone', 'contactEmail', 'taxId'],
      });
      if (changes.fields.length > 0) {
        await this.audit.record(
          { action: 'school_contact.updated', resource: 'tenant', metadata: { ...changes } },
          user,
          meta,
          tx,
        );
      }
      return after;
    });
  }
}
