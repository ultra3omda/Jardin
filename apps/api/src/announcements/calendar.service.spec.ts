import type { ConfigService } from '@nestjs/config';
import { describe, expect, it, vi } from 'vitest';

import { SchoolFilesService } from '../attendance/classroom/school-files.service';
import type { AuditTrailService } from '../common/audit/audit-trail.service';
import type { PrismaService } from '../common/prisma/prisma.service';
import type { R2Service } from '../common/r2/r2.service';
import { CalendarService } from './calendar.service';

const PDF = 'application/pdf';

/** A server whose stored files are served at this address, if any. */
function serverWith(publicUrl?: string) {
  const signedPutUrl = vi.fn().mockResolvedValue('https://storage.test/put');
  const get = (key: string, fallback?: string) => (key === 'r2.publicUrl' ? publicUrl : fallback);
  const config = { get } as unknown as ConfigService;
  const service = new CalendarService(
    {} as PrismaService,
    new SchoolFilesService({ signedPutUrl } as unknown as R2Service, config),
    config,
    {} as AuditTrailService,
  );
  return { service, signedPutUrl };
}

describe('the document of a circular', () => {
  it('gets an address that families can open', async () => {
    const { service } = serverWith('https://files.test');

    const { finalUrl } = await service.attachmentUploadUrl('school', PDF);

    expect(finalUrl).toMatch(/^https:\/\/files\.test\/circulars\/school\/.+\.pdf$/);
  });

  it('is refused before it is sent when nobody could open it afterwards', async () => {
    const { service, signedPutUrl } = serverWith();

    await expect(service.attachmentUploadUrl('school', PDF)).rejects.toMatchObject({
      status: 503,
      response: { code: 'R2_NOT_CONFIGURED', message: expect.stringContaining('fichiers') },
    });
    expect(signedPutUrl).not.toHaveBeenCalled();
  });

  it('is refused with a reason when it is not a PDF', async () => {
    const { service } = serverWith('https://files.test');

    await expect(service.attachmentUploadUrl('school', 'image/png')).rejects.toMatchObject({
      response: {
        code: 'ATTACHMENT_MUST_BE_PDF',
        message: 'Seuls les fichiers PDF sont acceptés.',
      },
    });
  });
});
