import type { ConfigService } from '@nestjs/config';
import { describe, expect, it, vi } from 'vitest';

import { SchoolFilesService } from '../attendance/classroom/school-files.service';
import type { AuditTrailService } from '../common/audit/audit-trail.service';
import type { DemoSchoolsService } from '../common/demo/demo-schools.service';
import type { PrismaService } from '../common/prisma/prisma.service';
import type { R2Service } from '../common/r2/r2.service';
import { CalendarService } from './calendar.service';

const TWENTY_MEGABYTES = 20 * 1024 * 1024;
const PDF = { contentType: 'application/pdf', size: TWENTY_MEGABYTES };
const DEMO_SCHOOL = 'demo-school';

/** A server whose stored files are served at this address, if any. */
function serverWith(publicUrl?: string) {
  const signedPutUrl = vi.fn().mockResolvedValue('https://storage.test/put');
  const get = (key: string, fallback?: string) => (key === 'r2.publicUrl' ? publicUrl : fallback);
  const config = { get } as unknown as ConfigService;
  const isDemo = (tenantId: string) => Promise.resolve(tenantId === DEMO_SCHOOL);
  const service = new CalendarService(
    {} as PrismaService,
    new SchoolFilesService({ signedPutUrl } as unknown as R2Service, config, {
      isDemo,
    } as unknown as DemoSchoolsService),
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

  it('is refused when it is too heavy, and from a demo school', async () => {
    const { service, signedPutUrl } = serverWith('https://files.test');
    const heavier = { ...PDF, size: TWENTY_MEGABYTES + 1 };

    await expect(service.attachmentUploadUrl('school', heavier)).rejects.toMatchObject({
      response: { code: 'UPLOAD_TOO_LARGE', megabytes: 20 },
    });
    await expect(service.attachmentUploadUrl(DEMO_SCHOOL, PDF)).rejects.toMatchObject({
      response: { code: 'DEMO_TAKES_NO_FILE' },
    });
    expect(signedPutUrl).not.toHaveBeenCalled();
  });

  it('is refused with a reason when it is not a PDF', async () => {
    const { service } = serverWith('https://files.test');
    const picture = { contentType: 'image/png', size: 1 };

    await expect(service.attachmentUploadUrl('school', picture)).rejects.toMatchObject({
      response: {
        code: 'ATTACHMENT_MUST_BE_PDF',
        message: 'Seuls les fichiers PDF sont acceptés.',
      },
    });
  });
});
