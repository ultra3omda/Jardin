import { ConfigService } from '@nestjs/config';
import { UserRole } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { SchoolFilesService } from '../attendance/classroom/school-files.service';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import type { AuditTrailService } from '../common/audit/audit-trail.service';
import type { DemoSchoolsService } from '../common/demo/demo-schools.service';
import type { PrismaService } from '../common/prisma/prisma.service';
import type { R2Service } from '../common/r2/r2.service';
import { HomeworkService } from './homework.service';

const TEACHER: AuthenticatedUser = {
  id: 'u_teach',
  email: 'teacher@example.test',
  tenantId: 't1',
  role: UserRole.TEACHER,
};

const TWENTY_MEGABYTES = 20 * 1024 * 1024;

describe('HomeworkService: attachments', () => {
  const signedPutUrl = vi.fn();
  const isDemo = vi.fn();
  let service: HomeworkService;

  beforeEach(() => {
    signedPutUrl.mockReset().mockResolvedValue('https://storage.example.test/signed');
    isDemo.mockReset().mockResolvedValue(false);
    const config = new ConfigService({ r2: { publicUrl: 'https://files.example.test' } });
    service = new HomeworkService(
      {} as PrismaService,
      new SchoolFilesService({ signedPutUrl } as unknown as R2Service, config, {
        isDemo,
      } as unknown as DemoSchoolsService),
      {} as AuditTrailService,
    );
  });

  it('opens a place for a PDF among the files of the school', async () => {
    const file = { contentType: 'application/pdf', size: TWENTY_MEGABYTES };

    const slot = await service.openAttachmentUpload(file, TEACHER);

    expect(slot.uploadUrl).toBe('https://storage.example.test/signed');
    expect(slot.finalUrl).toMatch(/^https:\/\/files\.example\.test\/homework\/t1\/[a-z0-9]+\.pdf$/);
  });

  it.each(['application/pdf', 'image/jpeg'])('refuses too heavy a file (%s)', async (type) => {
    const heavier = { contentType: type, size: TWENTY_MEGABYTES + 1 };

    await expect(service.openAttachmentUpload(heavier, TEACHER)).rejects.toMatchObject({
      response: { code: 'UPLOAD_TOO_LARGE', megabytes: 20 },
    });
    expect(signedPutUrl).not.toHaveBeenCalled();
  });

  it('asks whether the school of the teacher is a demo, and then takes nothing', async () => {
    isDemo.mockResolvedValue(true);
    const file = { contentType: 'application/pdf', size: 1 };

    await expect(service.openAttachmentUpload(file, TEACHER)).rejects.toMatchObject({
      response: { code: 'DEMO_TAKES_NO_FILE' },
    });
    expect(isDemo).toHaveBeenCalledWith(TEACHER.tenantId);
    expect(signedPutUrl).not.toHaveBeenCalled();
  });

  it('refuses a kind of file that a phone may not open', () => {
    const file = { contentType: 'application/zip', size: 1 };

    expect(() => service.openAttachmentUpload(file, TEACHER)).toThrowError(
      expect.objectContaining({
        response: expect.objectContaining({ code: 'ATTACHMENT_CONTENT_TYPE_FORBIDDEN' }),
      }),
    );
  });
});
