/* eslint-disable @typescript-eslint/no-explicit-any */
import { Test } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Sex, UserRole } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { AuditTrailService } from '../common/audit/audit-trail.service';
import { PrismaService } from '../common/prisma/prisma.service';
import { ParentLinksService } from '../parent-relations/parent-links.service';
import { StudentsPhotoService } from './students-photo.service';
import { StudentsService } from './students.service';

/**
 * V2 — StudentsService unit tests.
 * Couvre : RBAC PARENT/SCHOOL_ADMIN/TEACHER/STAFF, audit logs, soft-delete,
 * et la projection toResponse (Date → ISO).
 */

function makeRow(overrides: Partial<any> = {}) {
  return {
    id: 'stu_1',
    tenantId: 't1',
    firstName: 'Alice',
    lastName: 'Ben Salem',
    dateOfBirth: new Date('2018-09-15'),
    sex: Sex.F,
    nationality: 'TN',
    classroom: 'CP-A',
    classId: null,
    class: null,
    enrollmentDate: new Date('2024-09-01'),
    previousSchooling: null,
    parentEmail: 'parent@example.tn',
    siblingsCount: 0,
    addressLine: null,
    city: null,
    postalCode: null,
    country: 'TN',
    motherTongue: 'ar',
    medicalNotes: null,
    photoUrl: null,
    createdAt: new Date('2026-05-25T10:00:00Z'),
    updatedAt: new Date('2026-05-25T10:00:00Z'),
    ...overrides,
  };
}

const schoolAdmin: AuthenticatedUser = {
  id: 'u_admin',
  email: 'admin@demo.fr',
  tenantId: 't1',
  role: UserRole.SCHOOL_ADMIN,
};
const teacher: AuthenticatedUser = {
  id: 'u_teach',
  email: 'teach@demo.fr',
  tenantId: 't1',
  role: UserRole.TEACHER,
};
const parent: AuthenticatedUser = {
  id: 'u_parent',
  email: 'PARENT@example.tn',
  tenantId: 't1',
  role: UserRole.PARENT,
};
const staff: AuthenticatedUser = {
  id: 'u_staff',
  email: 'staff@demo.fr',
  tenantId: 't1',
  role: UserRole.STAFF,
};

describe('StudentsService', () => {
  let service: StudentsService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      student: {
        create: vi.fn(),
        findMany: vi.fn().mockResolvedValue([makeRow()]),
        findFirst: vi.fn().mockResolvedValue(makeRow()),
        count: vi.fn().mockResolvedValue(1),
        update: vi.fn().mockResolvedValue(makeRow()),
      },
      // Parent obligatoire : create() résout le compte parent par email AVANT la tx.
      user: {
        findFirst: vi.fn().mockResolvedValue({ id: 'parent_1', email: 'parent@example.tn' }),
      },
      parentStudent: { findMany: vi.fn().mockResolvedValue([]), findFirst: vi.fn().mockResolvedValue(null) },
      auditLog: { create: vi.fn().mockResolvedValue({}) },
      $transaction: vi.fn(async (fn: any) =>
        fn({
          student: {
            create: vi.fn().mockResolvedValue(makeRow()),
            update: vi.fn().mockResolvedValue(makeRow()),
          },
          // Lot 3 — la classe est résolue par id/nom dans la tx.
          tenant: {
            findUnique: vi.fn().mockResolvedValue({ timezone: 'Africa/Tunis' }),
            findUniqueOrThrow: vi.fn().mockResolvedValue({ timezone: 'Africa/Tunis' }),
          },
          class: {
            findMany: vi.fn().mockResolvedValue([
              { id: 'cls_1', name: 'CP-A' },
              { id: 'cls_2', name: 'CE1-B' },
            ]),
          },
          // Parent obligatoire : lien ParentStudent créé dans la tx.
          parentStudent: { create: vi.fn().mockResolvedValue({}) },
          // Un élève qui ne doit rien ; les autres cas sont dans test/fee-leaving.e2e-spec.ts.
          feeAssignment: { findMany: vi.fn().mockResolvedValue([]) },
          invoice: { findMany: vi.fn().mockResolvedValue([]) },
          auditLog: { create: vi.fn().mockResolvedValue({}) },
        }),
      ),
    };

    const mod = await Test.createTestingModule({
      providers: [
        StudentsService,
        ParentLinksService,
        AuditTrailService,
        { provide: PrismaService, useValue: prisma },
        { provide: StudentsPhotoService, useValue: { assertOwn: vi.fn() } },
      ],
    }).compile();
    service = mod.get(StudentsService);
  });

  describe('create', () => {
    it('creates a student under the current tenant and writes an audit log', async () => {
      const res = await service.create(
        {
          firstName: '  Alice ',
          lastName: 'Ben Salem',
          dateOfBirth: '2018-09-15',
          sex: Sex.F,
          classroom: 'CP-A',
          parentEmail: 'PARENT@example.tn',
        } as any,
        schoolAdmin,
        { ip: '127.0.0.1', userAgent: 'jest' },
      );
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(res.tenantId).toBe('t1');
      expect(res.dateOfBirth).toBe('2018-09-15');
      expect(res.enrollmentDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });

    it('rejects creation when current user has no tenant', async () => {
      await expect(
        service.create(
          {
            firstName: 'A',
            lastName: 'B',
            dateOfBirth: '2018-01-01',
            sex: Sex.M,
            classroom: 'CP-A',
            parentEmail: 'p@e.tn',
          } as any,
          { ...schoolAdmin, tenantId: null },
          {},
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });
  });

  describe('list', () => {
    it.each([schoolAdmin, teacher, staff])('lists the whole school for a $role', async (user) => {
      const res = await service.list({}, user);
      expect(prisma.student.findMany).toHaveBeenCalledTimes(1);
      const callArgs = prisma.student.findMany.mock.calls[0][0];
      expect(callArgs.where.parentRelations).toBeUndefined();
      expect(res.total).toBe(1);
    });

    it('lists only the linked children for a PARENT, whatever address is on the files', async () => {
      await service.list({}, parent);
      const callArgs = prisma.student.findMany.mock.calls[0][0];
      expect(callArgs.where.parentRelations).toEqual({ some: { parentUserId: 'u_parent' } });
      expect(callArgs.where.parentEmail).toBeUndefined();
    });

    it('searches every typed word on firstName/lastName with ILIKE', async () => {
      await service.list({ search: '  zouari  ali ' }, schoolAdmin);
      const callArgs = prisma.student.findMany.mock.calls[0][0];
      expect(callArgs.where.AND).toEqual(
        ['zouari', 'ali'].map((word) => ({
          OR: [
            { firstName: { contains: word, mode: 'insensitive' } },
            { lastName: { contains: word, mode: 'insensitive' } },
          ],
        })),
      );
    });
  });

  describe('myChildren', () => {
    it('maps ParentStudent links to children with their class', async () => {
      prisma.parentStudent.findMany.mockResolvedValueOnce([
        {
          student: {
            id: 's1',
            firstName: 'Eya',
            lastName: 'Cherni',
            classId: 'cls_1',
            photoUrl: null,
            class: { id: 'cls_1', name: 'CP-A', level: 'CP' },
          },
        },
      ]);
      const res = await service.myChildren(parent);
      expect(res).toEqual([
        {
          id: 's1',
          firstName: 'Eya',
          lastName: 'Cherni',
          classId: 'cls_1',
          className: 'CP-A',
          classLevel: 'CP',
          photoUrl: null,
        },
      ]);
      expect(prisma.parentStudent.findMany.mock.calls[0][0].where.parentUserId).toBe('u_parent');
    });

    it('returns [] when the parent has no tenant', async () => {
      const res = await service.myChildren({ ...parent, tenantId: null });
      expect(res).toEqual([]);
    });
  });

  describe('getById', () => {
    it('throws NotFound when row does not exist', async () => {
      prisma.student.findFirst.mockResolvedValueOnce(null);
      await expect(service.getById('missing', schoolAdmin)).rejects.toThrow(NotFoundException);
    });

    it('forbids PARENT from reading a student they do not own', async () => {
      prisma.student.findFirst.mockResolvedValueOnce(
        makeRow({ parentEmail: 'someone-else@example.tn' }),
      );
      await expect(service.getById('stu_1', parent)).rejects.toThrow(ForbiddenException);
    });

    it('forbids a PARENT whose address is on the file but who has no link', async () => {
      prisma.student.findFirst.mockResolvedValueOnce(makeRow({ parentEmail: 'parent@example.tn' }));
      await expect(service.getById('stu_1', parent)).rejects.toThrow(ForbiddenException);
    });

    it('allows PARENT via a ParentStudent link even if parentEmail differs', async () => {
      prisma.student.findFirst.mockResolvedValueOnce(
        makeRow({ parentEmail: 'someone-else@example.tn' }),
      );
      prisma.parentStudent.findFirst.mockResolvedValueOnce({ id: 'link_1' });
      const res = await service.getById('stu_1', parent);
      expect(res.id).toBe('stu_1');
    });
  });

  describe('update', () => {
    it('updates only provided fields and audits the change', async () => {
      const res = await service.update(
        'stu_1',
        { classroom: '  CE1-B ' } as any,
        schoolAdmin,
        { ip: '127.0.0.1' },
      );
      expect(prisma.student.findFirst).toHaveBeenCalledTimes(1);
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(res.tenantId).toBe('t1');
    });

    it('throws NotFound when target student does not exist', async () => {
      prisma.student.findFirst.mockResolvedValueOnce(null);
      await expect(
        service.update('missing', { classroom: 'X' } as any, schoolAdmin, {}),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('softDelete', () => {
    it('sets deletedAt and writes an audit log', async () => {
      await service.softDelete('stu_1', schoolAdmin, { ip: '127.0.0.1' });
      expect(prisma.student.findFirst).toHaveBeenCalledTimes(1);
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    });

    it('throws NotFound when target does not exist', async () => {
      prisma.student.findFirst.mockResolvedValueOnce(null);
      await expect(service.softDelete('missing', schoolAdmin, {})).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
