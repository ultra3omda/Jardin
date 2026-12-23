/**
 * Who opens a child's file. A parent does through a link and nothing else: the
 * contact address written on the file never gives access by itself, it only
 * tells the school which account to link.
 *
 * Requires the same env as the other e2e specs (DATABASE_URL, JWT_*_SECRET, migrations).
 */
import { createId } from '@paralleldrive/cuid2';
import {
  type AuditLog,
  type Prisma,
  RelationType,
  Sex,
  type Student,
  type Tenant,
  type User,
  UserRole,
} from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { AccountsHarness } from './support/accounts-harness';

const MEDICAL_NOTE = 'Allergie aux arachides';

interface Account {
  user: User;
  token: string;
}

describe('Parent access (e2e)', () => {
  let harness: AccountsHarness;
  let school: Tenant;
  let direction: Account;
  let father: Account;
  let mother: Account;

  beforeAll(async () => {
    harness = await AccountsHarness.start('parent-access');
  });

  beforeEach(async () => {
    school = await harness.createSchool();
    direction = await account(UserRole.SCHOOL_ADMIN);
    father = await account(UserRole.PARENT);
    mother = await account(UserRole.PARENT);
  });

  afterAll(async () => {
    await harness.stop();
  });

  it('opens the file to the parent the pupil was created with', async () => {
    const child = await createPupil(father);

    expect(await reach(father, child.id)).toEqual({ file: 200, list: 1, directory: 1 });
    expect(await reach(mother, child.id)).toEqual({ file: 403, list: 0, directory: 0 });
  });

  it('closes the file as soon as the link is removed', async () => {
    const child = await createPupil(father);

    await unlink(await linkOf(father, child.id));

    expect(await reach(father, child.id)).toEqual({ file: 403, list: 0, directory: 0 });
  });

  it('opens the file to every linked parent, not only to the one whose address is written on it', async () => {
    const child = await createPupil(father);

    await link(mother, child.id).expect(201);

    expect(await reach(mother, child.id)).toEqual({ file: 200, list: 1, directory: 1 });
    expect(await reach(father, child.id)).toEqual({ file: 200, list: 1, directory: 1 });
  });

  it('gives nothing to a parent who is only named by address', async () => {
    const child = await insertPupil({ parentEmail: father.user.email });

    expect(await reach(father, child.id)).toEqual({ file: 403, list: 0, directory: 0 });
  });

  it('forgets the address of a removed parent, so that nothing links them again', async () => {
    const child = await createPupil(father);
    await link(mother, child.id).expect(201);

    await unlink(await linkOf(father, child.id));
    expect(await contactOf(child.id)).toBe(mother.user.email);

    await unlink(await linkOf(mother, child.id));
    expect(await contactOf(child.id)).toBe('');
    await as(direction).delete(`/api/users/parents/${father.user.id}`).expect(204);
    await as(direction)
      .patch(`/api/users/parents/${father.user.id}`)
      .send({ isActive: true })
      .expect(200);
    expect(await linkedParents(child.id)).toEqual([]);
  });

  it('keeps the contact address when another parent is removed', async () => {
    const child = await createPupil(father);
    await link(mother, child.id).expect(201);

    await unlink(await linkOf(mother, child.id));

    expect(await contactOf(child.id)).toBe(father.user.email);
  });

  it('links the parent whose address is written on the file, and leaves the others to the direction', async () => {
    const child = await createPupil(father);

    await as(direction)
      .patch(`/api/students/${child.id}`)
      .send({ parentEmail: mother.user.email.toUpperCase() })
      .expect(200);

    expect(await contactOf(child.id)).toBe(mother.user.email);
    expect(await reach(mother, child.id)).toEqual({ file: 200, list: 1, directory: 1 });
    expect(await linkedParents(child.id)).toEqual([father.user.id, mother.user.id]);
  });

  it('does not link anybody when the address is saved unchanged', async () => {
    const child = await insertPupil({ parentEmail: father.user.email });

    await as(direction)
      .patch(`/api/students/${child.id}`)
      .send({ lastName: 'Corrigé', parentEmail: father.user.email })
      .expect(200);

    expect(await linkedParents(child.id)).toEqual([]);
  });

  it('links the child when the account of that address is created later', async () => {
    const child = await createPupil(father);
    const address = harness.email('late-parent');
    await as(direction)
      .patch(`/api/students/${child.id}`)
      .send({ parentEmail: address })
      .expect(200);
    expect(await linkedParents(child.id)).toEqual([father.user.id]);

    const created = await as(direction)
      .post('/api/users/parents')
      .send({ email: address, firstName: 'Lina', lastName: 'Tardive' })
      .expect(201);

    expect(await linkedParents(child.id)).toEqual([father.user.id, created.body.id]);
  });

  it('links the child when the closed account of that address is reopened', async () => {
    const child = await createPupil(father);
    await as(direction).delete(`/api/users/parents/${mother.user.id}`).expect(204);
    await as(direction)
      .patch(`/api/students/${child.id}`)
      .send({ parentEmail: mother.user.email })
      .expect(200);
    expect(await linkedParents(child.id)).toEqual([father.user.id]);

    await as(direction)
      .patch(`/api/users/parents/${mother.user.id}`)
      .send({ isActive: true })
      .expect(200);

    expect(await linkedParents(child.id)).toEqual([father.user.id, mother.user.id]);
  });

  it('never links the parent of another school who has the same address', async () => {
    const child = await createPupil(father);
    const elsewhere = await harness.createSchool();
    const address = harness.email('two-schools');
    await harness.createAccount(elsewhere.id, UserRole.PARENT, { email: address });

    await as(direction)
      .patch(`/api/students/${child.id}`)
      .send({ parentEmail: address })
      .expect(200);

    expect(await linkedParents(child.id)).toEqual([father.user.id]);
  });

  it('refuses to link the same parent twice, with a sentence', async () => {
    const child = await createPupil(father);

    const answer = await link(father, child.id).expect(400);

    expect(answer.body).toMatchObject({
      code: 'PARENT_STUDENT_LINK_ALREADY_EXISTS',
      message: 'Ce parent est déjà lié à cet élève.',
    });
  });

  it('keeps the trace of every link: who opened it, changed it and removed it', async () => {
    const child = await createPupil(father);
    const { body: relation } = await link(mother, child.id).expect(201);
    await as(direction)
      .patch(`/api/parent-relations/${relation.id}`)
      .send({ relationType: RelationType.LEGAL_GUARDIAN })
      .expect(200);
    await unlink(relation.id);

    const pair = { parentUserId: mother.user.id, studentId: child.id };
    expect(await traces('parent_link.')).toMatchObject([
      {
        action: 'parent_link.created',
        userId: direction.user.id,
        metadata: { parentUserId: father.user.id, studentId: child.id, origin: 'student_created' },
      },
      {
        action: 'parent_link.created',
        userId: direction.user.id,
        metadata: { ...pair, relationId: relation.id, relationType: 'MOTHER', origin: 'manual' },
      },
      {
        action: 'parent_link.updated',
        userId: direction.user.id,
        metadata: { ...pair, values: { relationType: { from: 'MOTHER', to: 'LEGAL_GUARDIAN' } } },
      },
      {
        action: 'parent_link.deleted',
        userId: direction.user.id,
        metadata: { ...pair, relationId: relation.id, relationType: 'LEGAL_GUARDIAN' },
      },
    ]);
  });

  it('keeps the old and new contact address, but never the content of a medical note', async () => {
    const child = await createPupil(father);
    await as(direction)
      .patch(`/api/students/${child.id}`)
      .send({ parentEmail: mother.user.email, medicalNotes: MEDICAL_NOTE })
      .expect(200);

    const [created, updated] = await traces('student.');
    expect(created).toMatchObject({
      action: 'student.created',
      metadata: { studentId: child.id, parentUserId: father.user.id },
    });
    expect(updated).toMatchObject({
      action: 'student.updated',
      metadata: {
        studentId: child.id,
        fields: ['parentEmail', 'medicalNotes'],
        values: { parentEmail: { from: father.user.email, to: mother.user.email } },
      },
    });
    expect(JSON.stringify(updated?.metadata)).not.toContain(MEDICAL_NOTE);
  });

  it('says when the account of a linked parent is closed', async () => {
    const child = await createPupil(father);
    await link(mother, child.id).expect(201);
    await as(direction).delete(`/api/users/parents/${father.user.id}`).expect(204);

    const { body } = await as(direction)
      .get(`/api/parent-relations?studentId=${child.id}`)
      .expect(200);

    const active = Object.fromEntries(
      (body.items as { parentUserId: string; parent: { isActive: boolean } }[]).map((r) => [
        r.parentUserId,
        r.parent.isActive,
      ]),
    );
    expect(active).toEqual({ [father.user.id]: false, [mother.user.id]: true });
  });

  it('leaves the removed pupils out of the children of a parent', async () => {
    const kept = await createPupil(father);
    const removed = await createPupil(father);
    await as(direction).delete(`/api/students/${removed.id}`).expect(204);

    const { body } = await as(direction)
      .get(`/api/parent-relations?parentUserId=${father.user.id}`)
      .expect(200);

    expect((body.items as { studentId: string }[]).map((r) => r.studentId)).toEqual([kept.id]);
    expect(body.total).toBe(1);
  });

  // ── Helpers ────────────────────────────────────────────────────────────────

  async function account(role: UserRole): Promise<Account> {
    const user = await harness.createAccount(school.id, role);
    return { user, token: (await harness.login(user)).accessToken };
  }

  type Verb = 'get' | 'post' | 'patch' | 'delete';

  function as({ token }: Account) {
    const send = (verb: Verb) => (path: string) =>
      harness.http[verb](path).set('Authorization', `Bearer ${token}`);
    return { get: send('get'), post: send('post'), patch: send('patch'), delete: send('delete') };
  }

  /** What a parent can open of a child, through each door of the API. */
  async function reach(parent: Account, studentId: string) {
    const [file, list, directory] = await Promise.all([
      as(parent).get(`/api/students/${studentId}`),
      as(parent).get('/api/students').expect(200),
      as(parent).get('/api/students/directory').expect(200),
    ]);
    return { file: file.status, list: list.body.total, directory: directory.body.total };
  }

  async function createPupil(parent: Account): Promise<Student> {
    const { id } = await prisma().class.upsert({
      where: {
        unique_class_per_year: { tenantId: school.id, schoolYear: '2026-2027', name: 'CP-A' },
      },
      create: {
        id: createId(),
        tenantId: school.id,
        schoolYear: '2026-2027',
        name: 'CP-A',
        level: 'CP',
      },
      update: {},
    });
    const { body } = await as(direction)
      .post('/api/students')
      .send({
        firstName: 'Yasmine',
        lastName: 'Ben Salem',
        dateOfBirth: '2019-04-12',
        sex: Sex.F,
        classId: id,
        parentEmail: parent.user.email,
      })
      .expect(201);
    return body as Student;
  }

  /** A pupil as the old import left them: an address, and no link. */
  function insertPupil(data: Partial<Prisma.StudentUncheckedCreateInput>): Promise<Student> {
    return prisma().student.create({
      data: {
        id: createId(),
        tenantId: school.id,
        firstName: 'Adam',
        lastName: 'Ben Salem',
        dateOfBirth: new Date('2018-02-03'),
        sex: Sex.M,
        classroom: 'CP-A',
        parentEmail: '',
        ...data,
      },
    });
  }

  function link(parent: Account, studentId: string) {
    return as(direction).post('/api/parent-relations').send({
      parentUserId: parent.user.id,
      studentId,
      relationType: RelationType.MOTHER,
    });
  }

  async function unlink(relationId: string): Promise<void> {
    await as(direction).delete(`/api/parent-relations/${relationId}`).expect(204);
  }

  async function linkOf(parent: Account, studentId: string): Promise<string> {
    const found = await prisma().parentStudent.findFirstOrThrow({
      where: { studentId, parentUserId: parent.user.id },
    });
    return found.id;
  }

  async function linkedParents(studentId: string): Promise<string[]> {
    const links = await prisma().parentStudent.findMany({
      where: { studentId },
      orderBy: { createdAt: 'asc' },
    });
    return links.map((l) => l.parentUserId);
  }

  async function contactOf(studentId: string): Promise<string> {
    return (await prisma().student.findUniqueOrThrow({ where: { id: studentId } })).parentEmail;
  }

  function traces(prefix: string): Promise<AuditLog[]> {
    return prisma().auditLog.findMany({
      where: { tenantId: school.id, action: { startsWith: prefix } },
      orderBy: { createdAt: 'asc' },
    });
  }

  function prisma() {
    return harness.prisma;
  }
});
