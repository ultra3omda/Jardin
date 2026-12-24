import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Prisma } from '@prisma/client';

import { ReportPhotosService } from '../../activities/photos/report-photos.service';
import { PrismaService } from '../../common/prisma/prisma.service';
import type { Letterhead } from '../templates/paper';

const MEGABYTE = 1024 * 1024;
/** A paper is worth more than its logo: nobody waits long for it. */
const LOGO_LIMITS = { photoBytes: 5 * MEGABYTE, reportBytes: 40 * MEGABYTE, milliseconds: 4_000 };

/** Reads how a school presents itself on the papers it gives to families. */
@Injectable()
export class LetterheadService {
  /** Its own: the one that the application knows by this name is that of the activity reports. */
  private readonly pictures = new ReportPhotosService();

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async of(tenantId: string): Promise<{ letterhead: Letterhead; timeZone: string }> {
    const school = await this.prisma.tenant.findUniqueOrThrow({
      where: { id: tenantId },
      select: {
        name: true,
        address: true,
        phone: true,
        contactEmail: true,
        taxId: true,
        brand: true,
        timezone: true,
      },
    });
    const { name, address, phone, contactEmail, taxId, timezone: timeZone } = school;
    const details = [
      address,
      [phone, contactEmail].filter(Boolean).join(', '),
      taxId && `Matricule fiscal : ${taxId}`,
    ].flatMap((detail) => detail || []);
    return { letterhead: { name, details, logo: await this.logoOf(school.brand) }, timeZone };
  }

  /** Null when there is none, or when it cannot be printed: the paper is given without it. */
  private async logoOf(brand: Prisma.JsonValue): Promise<Buffer | null> {
    const address =
      typeof brand === 'object' && brand && 'logoUrl' in brand ? brand.logoUrl : undefined;
    const storage = this.config.get<string>('r2.publicUrl');
    // The server only fetches what it stored itself, whatever is written in the brand.
    if (typeof address !== 'string' || !storage || !address.startsWith(`${storage}/`)) return null;
    const [logo] = await this.pictures.read([address], LOGO_LIMITS);
    return logo ?? null;
  }
}
