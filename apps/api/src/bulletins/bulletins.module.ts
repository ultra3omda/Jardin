import { Module } from '@nestjs/common';

import { BulletinDraftsService } from './bulletin-drafts.service';
import { BulletinIssuerService } from './bulletin-issuer.service';
import { BulletinPdfService } from './bulletin-pdf.service';
import { BulletinPrinterService } from './bulletin-printer.service';
import { BulletinsController } from './bulletins.controller';
import { BulletinsService } from './bulletins.service';
import { ClassBulletinsService } from './class-bulletins.service';

/** V6 — Bulletins (PDF generation). */
@Module({
  controllers: [BulletinsController],
  providers: [
    BulletinsService,
    ClassBulletinsService,
    BulletinDraftsService,
    BulletinIssuerService,
    BulletinPrinterService,
    BulletinPdfService,
  ],
  exports: [BulletinsService],
})
export class BulletinsModule {}
