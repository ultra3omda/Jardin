import { StreamableFile } from '@nestjs/common';
import type { Request, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { BulletinsController } from './bulletins.controller';
import type { BulletinsService } from './bulletins.service';
import type { ClassBulletinsService } from './class-bulletins.service';

describe('BulletinsController', () => {
  it('lets the framework send the PDF, so that nobody receives a card that is not saved yet', async () => {
    const pdf = Buffer.from('%PDF-1.4');
    const service = {
      generate: vi.fn().mockResolvedValue({
        pdf,
        bulletin: { id: 'b1', studentId: 'st1', gradePeriodId: 'p1' },
      }),
    } as unknown as BulletinsService;
    const res = { setHeader: vi.fn(), send: vi.fn(), end: vi.fn() };

    const file = await new BulletinsController(service, {} as ClassBulletinsService).generate(
      { id: 'u1', tenantId: 't1', role: 'SCHOOL_ADMIN' } as AuthenticatedUser,
      { studentId: 'st1', gradePeriodId: 'p1' },
      { headers: {}, get: () => undefined } as unknown as Request,
      res as unknown as Response,
    );

    expect(file).toBeInstanceOf(StreamableFile);
    expect(file.getHeaders()).toMatchObject({ type: 'application/pdf', length: pdf.length });
    expect(res.setHeader).toHaveBeenCalledWith('X-Bulletin-Id', 'b1');
    expect(res.send).not.toHaveBeenCalled();
    expect(res.end).not.toHaveBeenCalled();
  });
});
