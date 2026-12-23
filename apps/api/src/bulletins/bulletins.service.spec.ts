import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi, beforeEach } from 'vitest';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { BulletinPdfService } from './bulletin-pdf.service';
import { BulletinsService } from './bulletins.service';

const adminUser = {
  id: 'u_admin', tenantId: 't_demo', role: 'SCHOOL_ADMIN', email: 'admin@demo.tn',
} as AuthenticatedUser;

function buildPrismaMock() {
  return {
    student: { findFirst: vi.fn() },
    gradePeriod: { findFirst: vi.fn() },
    tenant: { findUnique: vi.fn() },
    evaluation: { findMany: vi.fn() },
    bulletin: {
      upsert: vi.fn(),
      findFirst: vi.fn(),
      findMany: vi.fn(),
    },
    parentStudent: { findFirst: vi.fn(), findMany: vi.fn() },
  };
}

const parentUser = {
  id: 'u_par', tenantId: 't_demo', role: 'PARENT', email: 'parent@demo.tn',
} as AuthenticatedUser;

function buildPdfMock() {
  return {
    render: vi.fn(async () => Buffer.from('%PDF-1.4 mock')),
  };
}

describe('BulletinsService', () => {
  let prisma: ReturnType<typeof buildPrismaMock>;
  let pdf: ReturnType<typeof buildPdfMock>;
  let service: BulletinsService;

  beforeEach(() => {
    prisma = buildPrismaMock();
    pdf = buildPdfMock();
    service = new BulletinsService(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      prisma as any,
      pdf as unknown as BulletinPdfService,
    );
  });

  it('throws when student not in tenant', async () => {
    prisma.student.findFirst.mockResolvedValue(null);
    await expect(service.generate({ studentId: 'st1', gradePeriodId: 'p1' }, adminUser))
      .rejects.toBeInstanceOf(NotFoundException);
  });

  it('throws when period not found', async () => {
    prisma.student.findFirst.mockResolvedValue({ id: 'st1', firstName: 'Lina', lastName: 'B', classroom: 'CP-A' });
    prisma.gradePeriod.findFirst.mockResolvedValue(null);
    await expect(service.generate({ studentId: 'st1', gradePeriodId: 'p_missing' }, adminUser))
      .rejects.toBeInstanceOf(NotFoundException);
  });

  /** One graded test of the pupil, as the evaluations query returns it. */
  function gradedTest(
    subject: { id: string; name: string; coefficient: number },
    score: number,
    maxScore = 20,
  ) {
    return {
      id: `e_${subject.id}_${score}_${maxScore}`,
      subjectId: subject.id,
      maxScore,
      title: 'Contrôle',
      date: new Date('2025-10-15'),
      subject,
      grades: [{ id: `g_${subject.id}_${score}`, studentId: 'st1', score }],
    };
  }

  const maths = { id: 'sub-math', name: 'Mathématiques', coefficient: 4 };
  const drawing = { id: 'sub-draw', name: 'Dessin', coefficient: 1 };

  /** A pupil of the school with these graded tests in the term. */
  function pupilWith(evaluations: ReturnType<typeof gradedTest>[]) {
    prisma.student.findFirst.mockResolvedValue({
      id: 'st1', firstName: 'Lina', lastName: 'Bouaziz', classroom: 'CP-A',
    });
    prisma.gradePeriod.findFirst.mockResolvedValue({
      id: 'p1', name: 'T1', schoolYear: '2025-2026',
    });
    prisma.tenant.findUnique.mockResolvedValue({ id: 't_demo', name: 'École Demo' });
    prisma.evaluation.findMany.mockResolvedValue(evaluations);
    prisma.bulletin.upsert.mockImplementation(async ({ create }: { create: Record<string, unknown> }) => ({
      ...create,
      generatedAt: new Date(),
    }));
  }

  it('weighs the general average by the coefficient the school gave each subject', async () => {
    pupilWith([gradedTest(maths, 16), gradedTest(drawing, 6)]);

    const { snapshot, pdf: file } = await service.generate(
      { studentId: 'st1', gradePeriodId: 'p1' },
      adminUser,
    );

    expect(snapshot.overallAverage).toBe(14);
    expect(snapshot.subjects.map((s) => [s.subjectName, s.coefficient, s.average])).toEqual([
      ['Dessin', 1, 6],
      ['Mathématiques', 4, 16],
    ]);
    expect(file).toBeInstanceOf(Buffer);
    expect(pdf.render).toHaveBeenCalledTimes(1);
  });

  it('counts every test of a subject the same, whatever it was marked out of', async () => {
    pupilWith([gradedTest(maths, 10, 10), gradedTest(maths, 10, 20)]);

    const { snapshot } = await service.generate(
      { studentId: 'st1', gradePeriodId: 'p1' },
      adminUser,
    );

    expect(snapshot.subjects).toHaveLength(1);
    expect(snapshot.subjects[0]?.average).toBe(15);
    expect(snapshot.subjects[0]?.grades.map((g) => g.scaledScore)).toEqual([20, 10]);
    expect(snapshot.overallAverage).toBe(15);
  });

  it('handles student with zero grades — overallAverage null, empty subjects', async () => {
    prisma.student.findFirst.mockResolvedValue({
      id: 'st1', firstName: 'L', lastName: 'B', classroom: 'CP-A',
    });
    prisma.gradePeriod.findFirst.mockResolvedValue({ id: 'p1', name: 'T1', schoolYear: '2025-2026' });
    prisma.tenant.findUnique.mockResolvedValue({ id: 't_demo', name: 'École Demo' });
    prisma.evaluation.findMany.mockResolvedValue([]);
    prisma.bulletin.upsert.mockImplementation(async ({ create }: { create: Record<string, unknown> }) => ({
      ...create,
      generatedAt: new Date(),
    }));

    const result = await service.generate({ studentId: 'st1', gradePeriodId: 'p1' }, adminUser);
    expect(result.snapshot.overallAverage).toBeNull();
    expect(result.snapshot.subjects).toHaveLength(0);
  });

  it('ignores evaluations whose student has no grade row', async () => {
    prisma.student.findFirst.mockResolvedValue({
      id: 'st1', firstName: 'L', lastName: 'B', classroom: 'CP-A',
    });
    prisma.gradePeriod.findFirst.mockResolvedValue({ id: 'p1', name: 'T1', schoolYear: '2025-2026' });
    prisma.tenant.findUnique.mockResolvedValue({ id: 't_demo', name: 'École Demo' });
    prisma.evaluation.findMany.mockResolvedValue([
      {
        id: 'e1', subjectId: 'sub-math', maxScore: 20, title: 'Contrôle 1', date: new Date('2025-09-15'),
        subject: { id: 'sub-math', name: 'Mathématiques' },
        grades: [],
      },
    ]);
    prisma.bulletin.upsert.mockImplementation(async ({ create }: { create: Record<string, unknown> }) => ({
      ...create,
      generatedAt: new Date(),
    }));

    const result = await service.generate({ studentId: 'st1', gradePeriodId: 'p1' }, adminUser);
    expect(result.snapshot.subjects).toHaveLength(0);
    expect(result.snapshot.overallAverage).toBeNull();
  });

  it('rejects when tenantId is missing', async () => {
    const noTenant = { ...adminUser, tenantId: null } as AuthenticatedUser;
    await expect(service.generate({ studentId: 'st1', gradePeriodId: 'p1' }, noTenant))
      .rejects.toBeInstanceOf(ForbiddenException);
  });

  it('getLatest: a parent can read the bulletin of their own child', async () => {
    prisma.parentStudent.findFirst.mockResolvedValue({ id: 'ps1' });
    prisma.bulletin.findFirst.mockResolvedValue({
      id: 'b1', studentId: 'st1', gradePeriodId: 'p1',
      generatedAt: new Date(), generatedById: 'u_admin', pdfUrl: null,
    });
    const res = await service.getLatest('st1', 'p1', parentUser);
    expect(res?.id).toBe('b1');
  });

  it('getLatest: a parent cannot read a bulletin of a child that is not theirs', async () => {
    prisma.parentStudent.findFirst.mockResolvedValue(null);
    await expect(service.getLatest('st_other', 'p1', parentUser))
      .rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.bulletin.findFirst).not.toHaveBeenCalled();
  });

  it('getPdf: a parent downloads their own child PDF (renders, no DB write)', async () => {
    prisma.parentStudent.findFirst.mockResolvedValue({ id: 'ps1' });
    prisma.student.findFirst.mockResolvedValue({ id: 'st1', firstName: 'Lina', lastName: 'B', classroom: 'CP-A' });
    prisma.gradePeriod.findFirst.mockResolvedValue({ id: 'p1', name: 'T2', schoolYear: '2025-2026' });
    prisma.tenant.findUnique.mockResolvedValue({ id: 't_demo', name: 'École Demo' });
    prisma.evaluation.findMany.mockResolvedValue([]);

    const pdf = await service.getPdf({ studentId: 'st1', gradePeriodId: 'p1' }, parentUser);
    expect(pdf).toBeInstanceOf(Buffer);
    expect(pdf!.toString()).toContain('%PDF');
    // Read-only: a parent download must NOT upsert a Bulletin row.
    expect(prisma.bulletin.upsert).not.toHaveBeenCalled();
  });

  it('getPdf: a parent cannot download a PDF for a child that is not theirs', async () => {
    prisma.parentStudent.findFirst.mockResolvedValue(null);
    await expect(service.getPdf({ studentId: 'st_other', gradePeriodId: 'p1' }, parentUser))
      .rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.student.findFirst).not.toHaveBeenCalled();
  });

  it('listForMyChildren: returns each child with its generated bulletins', async () => {
    prisma.parentStudent.findMany.mockResolvedValue([
      { student: { id: 'st1', firstName: 'Lina', lastName: 'B', classroom: 'CP-A' } },
    ]);
    prisma.bulletin.findMany.mockResolvedValue([
      {
        studentId: 'st1',
        gradePeriodId: 'p1',
        generatedAt: new Date('2026-01-10'),
        gradePeriod: { name: 'T1', schoolYear: '2025-2026' },
      },
    ]);
    const res = await service.listForMyChildren(parentUser);
    expect(res).toHaveLength(1);
    expect(res[0]!.studentName).toBe('Lina B');
    expect(res[0]!.bulletins).toHaveLength(1);
    expect(res[0]!.bulletins[0]!.gradePeriodName).toBe('T1');
  });

  it('listForMyChildren: returns [] when the parent has no children', async () => {
    prisma.parentStudent.findMany.mockResolvedValue([]);
    const res = await service.listForMyChildren(parentUser);
    expect(res).toEqual([]);
    expect(prisma.bulletin.findMany).not.toHaveBeenCalled();
  });
});
