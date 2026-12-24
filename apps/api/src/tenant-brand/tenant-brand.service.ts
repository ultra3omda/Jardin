import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { DEFAULT_BRAND, TenantBrand } from '@ecole-saas/shared';

import {
  SchoolFilesService,
  type UploadSlot,
} from '../attendance/classroom/school-files.service';
import { PrismaService } from '../common/prisma/prisma.service';
import {
  CreateBrandingUploadUrlDto,
  UpdateBrandingDto,
} from './dto/update-branding.dto';

const EXTENSIONS: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/svg+xml': 'svg',
  'image/x-icon': 'ico',
  'image/vnd.microsoft.icon': 'ico',
};

const PICTURES = ['logo', 'favicon'] as const;
type Picture = (typeof PICTURES)[number];

const folderOf = (tenantId: string, picture: Picture) => `tenants/${tenantId}/${picture}`;

@Injectable()
export class TenantBrandService {
  private readonly logger = new Logger(TenantBrandService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly files: SchoolFilesService,
  ) {}

  /**
   * Load the brand for a tenant (by id). Returns a fully-populated TenantBrand
   * by merging stored partial JSON over DEFAULT_BRAND. Safe to call for any
   * tenant — never throws if brand is null/empty.
   */
  async findByTenant(tenantId: string): Promise<TenantBrand> {
    return { ...DEFAULT_BRAND, ...(await this.chosenBy(tenantId)) };
  }

  /** What the school chose itself, without what Klasso gives in the place of the rest. */
  private async chosenBy(tenantId: string): Promise<Partial<TenantBrand>> {
    const t = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { brand: true },
    });
    return (t?.brand ?? {}) as Partial<TenantBrand>;
  }

  /**
   * Public-facing lookup by slug (used by the unauthenticated
   * GET /api/public/tenant-brand/:slug endpoint). Returns null on 404
   * or soft-deleted tenant.
   */
  async findBySlug(
    slug: string,
  ): Promise<{ name: string; brand: TenantBrand } | null> {
    const t = await this.prisma.tenant.findUnique({
      where: { slug: slug.toLowerCase() },
      select: { id: true, name: true, brand: true, deletedAt: true },
    });
    if (!t || t.deletedAt) return null;
    const stored = (t.brand ?? {}) as Partial<TenantBrand>;
    return { name: t.name, brand: { ...DEFAULT_BRAND, ...stored } };
  }

  /**
   * Update branding for a tenant. A new logo or favicon must be a file this
   * school sent to our storage: everybody's screen opens the address, and so
   * may our own server. The one already kept is not looked at again, since the
   * folders had another name before.
   *
   * Only what the school chose is kept: one that only adds its logo goes on
   * following the colours of Klasso, whatever they become.
   */
  async update(
    tenantId: string,
    dto: UpdateBrandingDto,
  ): Promise<TenantBrand> {
    const chosen = await this.chosenBy(tenantId);
    for (const picture of PICTURES) {
      const address = dto[`${picture}Url`];
      if (!address || address === chosen[`${picture}Url`]) continue;
      if (this.files.isUploaded(address, folderOf(tenantId, picture))) continue;
      throw new BadRequestException({
        code: 'BRAND_URL_NOT_IN_R2',
        message: "Cette image n'a pas été envoyée depuis Klasso. Ajoutez-la de nouveau.",
      });
    }
    // A field of the DTO that was not sent is there all the same, undefined.
    const sent = Object.fromEntries(Object.entries(dto).filter(([, value]) => value !== undefined));
    const next: Partial<TenantBrand> = { ...chosen, ...sent };

    await this.prisma.tenant.update({
      where: { id: tenantId },
      data: { brand: next as unknown as object },
    });

    this.logger.log(
      `tenant.brand.updated tenantId=${tenantId} fields=${Object.keys(sent).join(',')}`,
    );
    return { ...DEFAULT_BRAND, ...next };
  }

  /** Reset brand to NULL → DEFAULT_BRAND on next read. */
  async reset(tenantId: string): Promise<TenantBrand> {
    await this.prisma.tenant.update({
      where: { id: tenantId },
      // Prisma's typed update doesn't accept `null` for a JSON column literally —
      // cast through unknown is the documented escape hatch.
      data: { brand: null as unknown as undefined },
    });
    this.logger.log(`tenant.brand.reset tenantId=${tenantId}`);
    return DEFAULT_BRAND;
  }

  /**
   * A place for a new logo or favicon: the browser sends the file straight to
   * the storage, then the address comes back with the PATCH of the branding.
   */
  async createUploadUrl(
    tenantId: string,
    dto: CreateBrandingUploadUrlDto,
  ): Promise<UploadSlot> {
    const extension = EXTENSIONS[dto.contentType];
    if (!extension) {
      throw new BadRequestException({
        code: 'BRAND_CONTENT_TYPE_FORBIDDEN',
        message: 'Choisissez une image au format PNG, JPEG, SVG ou ICO.',
      });
    }
    return this.files.openUpload(folderOf(tenantId, dto.kind), dto.contentType, extension);
  }
}
