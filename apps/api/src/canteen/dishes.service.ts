import { Injectable, NotFoundException } from '@nestjs/common';
import { createId } from '@paralleldrive/cuid2';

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
  constructor(private readonly prisma: PrismaService) {}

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

  async update(tenantId: string, id: string, dto: UpdateDishDto) {
    const d = await this.prisma.dish.findFirst({ where: { id, tenantId, deletedAt: null } });
    if (!d) throw dishNotFound();
    const { ingredients, allergens, ...rest } = dto;
    return this.prisma.dish.update({
      where: { id },
      data: {
        ...rest,
        ...(ingredients ? { ingredients: distinctTexts(ingredients) } : {}),
        ...(allergens ? { allergens: distinctTexts(allergens) } : {}),
      },
    });
  }

  async remove(tenantId: string, id: string) {
    const d = await this.prisma.dish.findFirst({ where: { id, tenantId, deletedAt: null } });
    if (!d) throw dishNotFound();
    await this.prisma.dish.update({ where: { id }, data: { deletedAt: new Date() } });
  }
}
