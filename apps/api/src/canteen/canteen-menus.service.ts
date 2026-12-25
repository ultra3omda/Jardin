import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { createId } from '@paralleldrive/cuid2';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import type { RequestMeta } from '../auth/utils/request-meta.utils';
import { AuditTrailService } from '../common/audit/audit-trail.service';
import { PrismaService } from '../common/prisma/prisma.service';
import { createOrRevive, TWIN_SELECT } from '../student-health/shared/create-or-revive';
import { realChanges } from '../student-health/shared/entry-trace';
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
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditTrailService,
  ) {}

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
    return this.toResponse(await this.find(id, user));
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
    { dishIds, starter, main, dessert, vegetarian }: UpdateCanteenMenuDto,
    user: AuthenticatedUser,
    meta: RequestMeta = {},
  ): Promise<CanteenMenuResponseDto> {
    const existing = await this.find(id, user);
    await this.assertDishes(existing.tenantId, dishIds, existing.dishIds);
    const row = await this.prisma.$transaction(async (tx) => {
      const saved = await tx.canteenMenu.update({
        where: { id },
        data: { dishIds, starter, main, dessert, vegetarian },
      });
      const contentOf = await readContents(tx, [existing, saved]);
      const after = contentOf(saved);
      const changes = realChanges(contentOf(existing), after, Object.keys(after));
      if (changes.fields.length > 0) {
        await this.trace(tx, 'canteen_menu.updated', existing, changes, user, meta);
      }
      return saved;
    });
    return this.toResponse(row);
  }

  async remove(id: string, user: AuthenticatedUser, meta: RequestMeta = {}): Promise<void> {
    const existing = await this.find(id, user);
    await this.prisma.$transaction(async (tx) => {
      const contentOf = await readContents(tx, [existing]);
      await tx.canteenMenu.update({ where: { id }, data: { deletedAt: new Date() } });
      await this.trace(tx, 'canteen_menu.deleted', existing, contentOf(existing), user, meta);
    });
  }

  private async find(id: string, user: AuthenticatedUser): Promise<Row> {
    if (!user.tenantId) throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    const menu = await this.prisma.canteenMenu.findFirst({
      where: { id, tenantId: user.tenantId, deletedAt: null },
    });
    if (!menu) throw new NotFoundException({ code: 'CANTEEN_MENU_NOT_FOUND' });
    return menu;
  }

  private trace(
    tx: Prisma.TransactionClient,
    action: string,
    { id, date }: Row,
    details: Prisma.InputJsonObject,
    user: AuthenticatedUser,
    meta: RequestMeta,
  ): Promise<void> {
    const metadata = { menuId: id, date: dayOf(date), ...details };
    return this.audit.record({ action, resource: 'canteen_menu', metadata }, user, meta, tx);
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
        date: dayOf(r.date),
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

const dayOf = (date: Date): string => date.toISOString().slice(0, 10);

/** Gives what is written on each of these menus, for the audit trail: their dishes by their name. */
async function readContents(db: Pick<Prisma.TransactionClient, 'dish'>, menus: [Row, ...Row[]]) {
  const dishesOf = await readMenuDishes(db, menus[0].tenantId, menus);
  return ({ starter, main, dessert, vegetarian, dishIds }: Row) => ({
    starter,
    main,
    dessert,
    vegetarian,
    dishes: dishesOf({ dishIds }).map(({ name }) => name),
  });
}
