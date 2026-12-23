import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { createId } from '@paralleldrive/cuid2';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { PrismaService } from '../common/prisma/prisma.service';
import { createOrRevive, TWIN_SELECT } from '../student-health/shared/create-or-revive';
import { pageOf } from '../student-health/shared/list-page';
import { dishNotFound } from './dishes.service';
import type {
  CanteenMenuResponseDto,
  CreateCanteenMenuDto,
  ListCanteenMenusQueryDto,
  ListCanteenMenusResponseDto,
  UpdateCanteenMenuDto,
} from './dto/canteen-menu.dto';
import { distinctTexts, inFrenchOrder, readMenuDishes } from './menu-dishes';

type Row = Prisma.CanteenMenuGetPayload<Record<string, never>>;

@Injectable()
export class CanteenMenusService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    query: ListCanteenMenusQueryDto,
    user: AuthenticatedUser,
  ): Promise<ListCanteenMenusResponseDto> {
    if (!user.tenantId) throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    const where: Prisma.CanteenMenuWhereInput = { tenantId: user.tenantId, deletedAt: null };
    if (query.from || query.to) {
      where.date = {
        ...(query.from ? { gte: new Date(query.from) } : {}),
        ...(query.to ? { lte: new Date(query.to) } : {}),
      };
    }
    const { page, pageSize, skip } = pageOf(query);
    const [rows, total] = await Promise.all([
      this.prisma.canteenMenu.findMany({ where, orderBy: { date: 'desc' }, skip, take: pageSize }),
      this.prisma.canteenMenu.count({ where }),
    ]);
    return { items: await this.toResponses(user.tenantId, rows), total, page, pageSize };
  }

  async getById(id: string, user: AuthenticatedUser): Promise<CanteenMenuResponseDto> {
    if (!user.tenantId) throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    const row = await this.prisma.canteenMenu.findFirst({
      where: { id, tenantId: user.tenantId, deletedAt: null },
    });
    if (!row) throw new NotFoundException({ code: 'CANTEEN_MENU_NOT_FOUND' });
    return this.toResponse(row);
  }

  /** Every dish is of the school's catalogue, or already on the menu. */
  private async assertDishes(
    tenantId: string,
    dishIds: string[] = [],
    onMenu: string[] = [],
  ): Promise<void> {
    const added = dishIds.filter((id) => !onMenu.includes(id));
    if (added.length === 0) return;
    const known = await this.prisma.dish.count({
      where: { tenantId, id: { in: added }, deletedAt: null },
    });
    if (known < added.length) throw dishNotFound();
  }

  async create(
    dto: CreateCanteenMenuDto,
    user: AuthenticatedUser,
  ): Promise<CanteenMenuResponseDto> {
    if (!user.tenantId) throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    const { tenantId } = user;
    const date = new Date(dto.date);
    await this.assertDishes(tenantId, dto.dishIds);
    const content = {
      starter: dto.starter ?? null,
      main: dto.main ?? null,
      dessert: dto.dessert ?? null,
      vegetarian: dto.vegetarian ?? null,
      dishIds: dto.dishIds ?? [],
    };
    const row = await this.prisma.$transaction(async (tx) =>
      createOrRevive({
        duplicate: {
          code: 'CANTEEN_MENU_ALREADY_EXISTS',
          message: "Un menu existe déjà pour ce jour. Modifiez-le au lieu d'en créer un autre.",
        },
        twin: await tx.canteenMenu.findFirst({ where: { tenantId, date }, select: TWIN_SELECT }),
        create: () =>
          tx.canteenMenu.create({ data: { id: createId(), tenantId, date, ...content } }),
        revive: (id) =>
          tx.canteenMenu.updateMany({
            where: { id, tenantId, deletedAt: { not: null } },
            data: { ...content, createdAt: new Date(), deletedAt: null },
          }),
        read: (id) => tx.canteenMenu.findFirstOrThrow({ where: { id, tenantId } }),
      }),
    );
    return this.toResponse(row);
  }

  async update(
    id: string,
    dto: UpdateCanteenMenuDto,
    user: AuthenticatedUser,
  ): Promise<CanteenMenuResponseDto> {
    if (!user.tenantId) throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    const existing = await this.prisma.canteenMenu.findFirst({
      where: { id, tenantId: user.tenantId, deletedAt: null },
    });
    if (!existing) throw new NotFoundException({ code: 'CANTEEN_MENU_NOT_FOUND' });
    await this.assertDishes(user.tenantId, dto.dishIds, existing.dishIds);
    const row = await this.prisma.canteenMenu.update({
      where: { id },
      data: {
        ...(dto.dishIds !== undefined ? { dishIds: dto.dishIds } : {}),
        ...(dto.starter !== undefined ? { starter: dto.starter } : {}),
        ...(dto.main !== undefined ? { main: dto.main } : {}),
        ...(dto.dessert !== undefined ? { dessert: dto.dessert } : {}),
        ...(dto.vegetarian !== undefined ? { vegetarian: dto.vegetarian } : {}),
      },
    });
    return this.toResponse(row);
  }

  async remove(id: string, user: AuthenticatedUser): Promise<void> {
    if (!user.tenantId) throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    const existing = await this.prisma.canteenMenu.findFirst({
      where: { id, tenantId: user.tenantId, deletedAt: null },
    });
    if (!existing) throw new NotFoundException({ code: 'CANTEEN_MENU_NOT_FOUND' });
    await this.prisma.canteenMenu.update({ where: { id }, data: { deletedAt: new Date() } });
  }

  private async toResponse(row: Row): Promise<CanteenMenuResponseDto> {
    const [response] = await this.toResponses(row.tenantId, [row]);
    return response!;
  }

  private async toResponses(tenantId: string, rows: Row[]): Promise<CanteenMenuResponseDto[]> {
    const dishesOf = await readMenuDishes(this.prisma, tenantId, rows);
    return rows.map((r) => {
      const dishes = dishesOf(r).map(({ id, name, allergens }) => ({ id, name, allergens }));
      return {
        id: r.id,
        date: r.date.toISOString().slice(0, 10),
        starter: r.starter,
        main: r.main,
        dessert: r.dessert,
        vegetarian: r.vegetarian,
        dishes,
        allergens: inFrenchOrder(distinctTexts(dishes.flatMap((dish) => dish.allergens))),
        createdAt: r.createdAt.toISOString(),
        updatedAt: r.updatedAt.toISOString(),
      };
    });
  }
}
