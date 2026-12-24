import { ConfigService } from '@nestjs/config';
import { UserRole } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { SchoolFilesService } from '../attendance/classroom/school-files.service';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import type { AuditTrailService } from '../common/audit/audit-trail.service';
import type { PrismaService } from '../common/prisma/prisma.service';
import type { R2Service } from '../common/r2/r2.service';
import { HomeworkService } from './homework.service';

const TEACHER: AuthenticatedUser = {
  id: 'u_teach',
  email: 'teacher@example.test',
  tenantId: 't1',
  role: UserRole.TEACHER,
};

describe('HomeworkService: attachments', () => {
  const signedPutUrl = vi.fn();
  let service: HomeworkService;

  beforeEach(() => {
    signedPutUrl.mockResolvedValue('https://storage.example.test/signed');
    const config = new ConfigService({ r2: { publicUrl: 'https://files.example.test' } });
    service = new HomeworkService(
      {} as PrismaService,
      new SchoolFilesService({ signedPutUrl } as unknown as R2Service, config),
      {} as AuditTrailService,
    );
  });

  it('opens a place for a PDF among the files of the school', async () => {
    const slot = await service.openAttachmentUpload('application/pdf', TEACHER);

    expect(slot.uploadUrl).toBe('https://storage.example.test/signed');
    expect(slot.finalUrl).toMatch(/^https:\/\/files\.example\.test\/homework\/t1\/[a-z0-9]+\.pdf$/);
  });

  it('refuses a kind of file that a phone may not open', () => {
    expect(() => service.openAttachmentUpload('application/zip', TEACHER)).toThrowError(
      expect.objectContaining({
        response: expect.objectContaining({ code: 'ATTACHMENT_CONTENT_TYPE_FORBIDDEN' }),
      }),
    );
  });
});
