import { Injectable, NotFoundException } from '@nestjs/common';
import { createId } from '@paralleldrive/cuid2';
import type { Prisma } from '@prisma/client';

import { schoolOf } from '../attendance/classroom/school-checks';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import type { RequestMeta } from '../auth/utils/request-meta.utils';
import { AuditTrailService } from '../common/audit/audit-trail.service';
import { PrismaService } from '../common/prisma/prisma.service';
import type { CreateSupplierDto, SupplierDto, UpdateSupplierDto } from './dto/supplier.dto';

const WITH_COUNT = {
  _count: { select: { expenses: { where: { deletedAt: null } } } },
} satisfies Prisma.SupplierInclude;

type SupplierWithCount = Prisma.SupplierGetPayload<{ include: typeof WITH_COUNT }>;

/** A supplier the school still works with, or a 404: an id is never taken on trust. */
export async function supplierOf(
  db: Pick<Prisma.TransactionClient, 'supplier'>,
  tenantId: string,
  id: string,
): Promise<SupplierWithCount> {
  const supplier = await db.supplier.findFirst({
    where: { id, tenantId, deletedAt: null },
    include: WITH_COUNT,
  });
  if (!supplier) {
    throw new NotFoundException({
      code: 'SUPPLIER_NOT_FOUND',
      message: 'Ce fournisseur est introuvable. Il a peut-être été supprimé.',
    });
  }
  return supplier;
}

/** The people a school buys from. */
@Injectable()
export class SuppliersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditTrailService,
  ) {}

  async list(user: AuthenticatedUser): Promise<SupplierDto[]> {
    const suppliers = await this.prisma.supplier.findMany({
      where: { tenantId: schoolOf(user), deletedAt: null },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      include: WITH_COUNT,
    });
    return suppliers.map(toResponse);
  }

  async create(user: AuthenticatedUser, dto: CreateSupplierDto): Promise<SupplierDto> {
    const supplier = await this.prisma.supplier.create({
      data: { ...dto, id: createId(), tenantId: schoolOf(user), name: dto.name.trim() },
      include: WITH_COUNT,
    });
    return toResponse(supplier);
  }

  async update(user: AuthenticatedUser, id: string, dto: UpdateSupplierDto): Promise<SupplierDto> {
    await supplierOf(this.prisma, schoolOf(user), id);
    const supplier = await this.prisma.supplier.update({
      where: { id },
      data: { ...dto, name: dto.name?.trim() },
      include: WITH_COUNT,
    });
    return toResponse(supplier);
  }

  /** Takes it out of the list. The expenses paid to it still name it. */
  async remove(user: AuthenticatedUser, id: string, meta: RequestMeta): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const { name, _count } = await supplierOf(tx, schoolOf(user), id);
      await tx.supplier.update({ where: { id }, data: { deletedAt: new Date() } });
      const metadata = { supplierId: id, name, expenseCount: _count.expenses };
      const event = { action: 'supplier.deleted', resource: 'supplier', metadata };
      await this.audit.record(event, user, meta, tx);
    });
  }
}

function toResponse(supplier: SupplierWithCount): SupplierDto {
  const { id, name, phone, email, taxId, notes, _count } = supplier;
  return { id, name, phone, email, taxId, notes, expenseCount: _count.expenses };
}
