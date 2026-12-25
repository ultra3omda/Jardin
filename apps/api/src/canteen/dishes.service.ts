import { Injectable, NotFoundException } from '@nestjs/common';
import { createId } from '@paralleldrive/cuid2';
import type { Dish, Prisma } from '@prisma/client';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import type { RequestMeta } from '../auth/utils/request-meta.utils';
import { AuditTrailService, describeChanges } from '../common/audit/audit-trail.service';
import { PrismaService } from '../common/prisma/prisma.service';
import { CreateDishDto, UpdateDishDto } from './dto/canteen-extra.dto';
import { distinctTexts } from './menu-dishes';

export function dishNotFound(): NotFoundException {
  return new NotFoundException({
    code: 'DISH_NOT_FOUND',
    message: "Ce plat n'existe pas ou a été retiré du catalogue.",
  });
}

/** G4 — Catalogue de plats (PlatsCantine / Ingrediants). */
@Injectable()
export class DishesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditTrailService,
  ) {}

  list(tenantId: string) {
    return this.prisma.dish.findMany({
      where: { tenantId, deletedAt: null },
      orderBy: { name: 'asc' },
    });
  }

  create(tenantId: string, dto: CreateDishDto) {
    return this.prisma.dish.create({
      data: {
        id: createId(),
        tenantId,
        name: dto.name,
        ingredients: distinctTexts(dto.ingredients ?? []),
        allergens: distinctTexts(dto.allergens ?? []),
      },
    });
  }

  async update(
    tenantId: string,
    id: string,
    { ingredients, allergens, ...rest }: UpdateDishDto,
    user: AuthenticatedUser,
    meta: RequestMeta = {},
  ) {
    const dish = await this.find(tenantId, id);
    const data = {
      ...rest,
      ...(ingredients ? { ingredients: distinctTexts(ingredients) } : {}),
      ...(allergens ? { allergens: distinctTexts(allergens) } : {}),
    };
    const changes = describeChanges(dish, data, {
      show: ['name', 'ingredients', 'allergens', 'active'],
    });
    return this.prisma.$transaction(async (tx) => {
      if (changes.fields.length > 0) {
        await this.trace(tx, 'dish.updated', dish, changes, user, meta);
      }
      return tx.dish.update({ where: { id }, data });
    });
  }

  async remove(tenantId: string, id: string, user: AuthenticatedUser, meta: RequestMeta = {}) {
    const dish = await this.find(tenantId, id);
    const { allergens } = dish;
    await this.prisma.$transaction(async (tx) => {
      await tx.dish.update({ where: { id }, data: { deletedAt: new Date() } });
      await this.trace(tx, 'dish.deleted', dish, { allergens }, user, meta);
    });
  }

  private async find(tenantId: string, id: string): Promise<Dish> {
    const dish = await this.prisma.dish.findFirst({ where: { id, tenantId, deletedAt: null } });
    if (!dish) throw dishNotFound();
    return dish;
  }

  private trace(
    tx: Prisma.TransactionClient,
    action: string,
    { id, name }: Dish,
    details: Prisma.InputJsonObject,
    user: AuthenticatedUser,
    meta: RequestMeta,
  ): Promise<void> {
    const metadata = { dishId: id, name, ...details };
    return this.audit.record({ action, resource: 'dish', metadata }, user, meta, tx);
  }
}
