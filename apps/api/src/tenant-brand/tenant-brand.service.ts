import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DEFAULT_BRAND, TenantBrand } from '@ecole-saas/shared';

import {
  SchoolFilesService,
  type UploadSlot,
} from '../attendance/classroom/school-files.service';
import { waitForTurn } from '../attendance/classroom/turn';
import type { RequestMeta } from '../auth/utils/request-meta.utils';
import { AuditTrailService, describeChanges } from '../common/audit/audit-trail.service';
import { PrismaService } from '../common/prisma/prisma.service';
import { TenantContextService } from '../common/tenant/tenant-context.service';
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

/** The trace of a change keeps the colours; of a picture, only that it is another one. */
const TRACED = {
  show: ['primaryColor', 'primaryHover', 'secondaryColor', 'emailHeaderColor'],
  hide: ['logoUrl', 'faviconUrl'],
} as const;

type Chosen = Partial<TenantBrand>;

@Injectable()
export class TenantBrandService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly files: SchoolFilesService,
    private readonly audit: AuditTrailService,
    private readonly tenantContext: TenantContextService,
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
  private async chosenBy(
    tenantId: string,
    db: Pick<Prisma.TransactionClient, 'tenant'> = this.prisma,
  ): Promise<Chosen> {
    const t = await db.tenant.findUnique({
      where: { id: tenantId },
      select: { brand: true },
    });
    return (t?.brand ?? {}) as Chosen;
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
   * Update branding for a tenant. Only what the school chose is kept: one that
   * only adds its logo goes on following the colours of Klasso, whatever they
   * become.
   */
  update(tenantId: string, dto: UpdateBrandingDto, meta: RequestMeta = {}): Promise<TenantBrand> {
    // A field of the DTO that was not sent is there all the same, undefined.
    const sent: Chosen = Object.fromEntries(
      Object.entries(dto).filter(([, value]) => value !== undefined),
    );
    return this.change(tenantId, 'tenant.brand.updated', meta, (chosen) => {
      this.refusePicturesFromElsewhere(tenantId, sent, chosen);
      return { ...chosen, ...sent };
    });
  }

  /** Reset brand to NULL → DEFAULT_BRAND on next read. */
  reset(tenantId: string, meta: RequestMeta = {}): Promise<TenantBrand> {
    return this.change(tenantId, 'tenant.brand.reset', meta, () => null);
  }

  /** Writes another look, with the trace of what it changes: one person at a time. */
  private change(
    tenantId: string,
    action: string,
    meta: RequestMeta,
    lookAfter: (chosen: Chosen) => Chosen | null,
  ): Promise<TenantBrand> {
    return this.prisma.$transaction(async (tx) => {
      await waitForTurn(tx, `brand:${tenantId}`);
      const chosen = await this.chosenBy(tenantId, tx);
      const next = lookAfter(chosen);
      await tx.tenant.update({
        where: { id: tenantId },
        data: { brand: next ?? Prisma.DbNull },
      });

      const look = { ...DEFAULT_BRAND, ...next };
      const metadata = describeChanges({ ...DEFAULT_BRAND, ...chosen }, look, TRACED);
      if (metadata.fields.length > 0) {
        const event = { action, resource: 'tenant', metadata };
        await this.audit.record(event, { id: this.authorId(), tenantId }, meta, tx);
      }
      return look;
    });
  }

  /** Whoever is signed in: the first settings of a school change its look too. */
  private authorId(): string {
    const userId = this.tenantContext.get()?.userId;
    if (!userId) throw new Error('Nobody is signed in: a change of look has no author.');
    return userId;
  }

  /**
   * A new logo or favicon must be a file this school sent to our storage:
   * everybody's screen opens the address, and so may our own server. The one
   * already kept is not looked at again, since the folders had another name
   * before.
   */
  private refusePicturesFromElsewhere(tenantId: string, sent: Chosen, chosen: Chosen): void {
    for (const picture of PICTURES) {
      const address = sent[`${picture}Url`];
      if (!address || address === chosen[`${picture}Url`]) continue;
      if (this.files.isUploaded(address, folderOf(tenantId, picture))) continue;
      throw new BadRequestException({
        code: 'BRAND_URL_NOT_IN_R2',
        message: "Cette image n'a pas été envoyée depuis Klasso. Ajoutez-la de nouveau.",
      });
    }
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
