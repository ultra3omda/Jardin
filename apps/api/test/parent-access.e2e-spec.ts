/**
 * Who opens a child's file. A parent does through a link and nothing else: the
 * contact address written on the file never gives access by itself, it only
 * tells the school which account to link.
 *
 * Requires the same env as the other e2e specs (DATABASE_URL, JWT_*_SECRET, migrations).
 */
import { type Class, RelationType, Sex, type Student, type Tenant, UserRole } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { type Account, SchoolHarness } from './support/school-harness';

const MEDICAL_NOTE = 'Allergie aux arachides';

describe('Parent access (e2e)', () => {
  let harness: SchoolHarness;
  let school: Tenant;
  let schoolClass: Class;
  let direction: Account;
  let father: Account;
  let mother: Account;

  beforeAll(async () => {
    harness = await SchoolHarness.start('parent-access');
  });

  beforeEach(async () => {
    school = await harness.openSchool();
    schoolClass = await harness.addClass(school);
    direction = await harness.account(school, UserRole.SCHOOL_ADMIN);
    father = await harness.account(school, UserRole.PARENT);
    mother = await harness.account(school, UserRole.PARENT);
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
    const child = await harness.addPupil(school, schoolClass, { parentEmail: father.user.email });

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
    const child = await harness.addPupil(school, schoolClass, { parentEmail: father.user.email });

    await as(direction)
      .patch(`/api/students/${child.id}`)
      .send({ lastName: 'Corrigé', parentEmail: father.user.email })
      .expect(200);

    expect(await linkedParents(child.id)).toEqual([]);
  });

  it('links the child when the account of that address is created later', async () => {
    const child = await createPupil(father);
    const address = harness.accounts.email('late-parent');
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
    const elsewhere = await harness.openSchool();
    const address = harness.accounts.email('two-schools');
    const stranger = await harness.account(elsewhere, UserRole.PARENT, { email: address });
    const write = (parentEmail: string) =>
      as(direction).patch(`/api/students/${child.id}`).send({ parentEmail });

    const unused = await write(harness.accounts.email('nobody'));
    const usedElsewhere = await write(address);

    expect(await linkedParents(child.id)).toEqual([father.user.id]);
    expect(await reach(stranger, child.id)).toEqual({ file: 404, list: 0, directory: 0 });
    // Nor may the answer tell a school that the address is known to another one.
    expect(usedElsewhere.status).toBe(unused.status);
    expect(usedElsewhere.body).toEqual({
      ...unused.body,
      parentEmail: address,
      updatedAt: expect.any(String),
    });
  });

  it('refuses to link the same parent twice, with a sentence', async () => {
    const child = await createPupil(father);

    const answer = await link(father, child.id).expect(400);

    expect(answer.body).toMatchObject({
      code: 'PARENT_STUDENT_LINK_ALREADY_EXISTS',
      message: 'Ce parent est déjà lié à cet élève.',
    });
  });

  it('does not take the text "false" for a yes when the main contact is chosen', async () => {
    const child = await createPupil(father);
    await link(mother, child.id).expect(201);
    const relation = `/api/parent-relations/${await linkOf(mother, child.id)}`;

    await as(direction).patch(relation).send({ isPrimaryContact: 'false' }).expect(400);

    const kept = await harness.prisma.parentStudent.findFirstOrThrow({
      where: { studentId: child.id, parentUserId: mother.user.id },
    });
    expect(kept.isPrimaryContact).toBe(false);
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
    expect(await harness.traces(school, 'parent_link.')).toMatchObject([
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

    const [created, updated] = await harness.traces(school, 'student.');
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

  /** What a parent can open of a child, through each door of the API. */
  async function reach(parent: Account, studentId: string) {
    const [file, list, directory] = await Promise.all([
      as(parent).get(`/api/students/${studentId}`),
      as(parent).get('/api/students').expect(200),
      as(parent).get('/api/students/directory').expect(200),
    ]);
    return { file: file.status, list: list.body.total, directory: directory.body.total };
  }

  /** Through the form, which asks for the account of a parent. */
  async function createPupil(parent: Account): Promise<Student> {
    const { body } = await as(direction)
      .post('/api/students')
      .send({
        firstName: 'Yasmine',
        lastName: 'Ben Salem',
        dateOfBirth: '2019-04-12',
        sex: Sex.F,
        classId: schoolClass.id,
        parentEmail: parent.user.email,
      })
      .expect(201);
    return body as Student;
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
    const found = await harness.prisma.parentStudent.findFirstOrThrow({
      where: { studentId, parentUserId: parent.user.id },
    });
    return found.id;
  }

  async function linkedParents(studentId: string): Promise<string[]> {
    const links = await harness.prisma.parentStudent.findMany({
      where: { studentId },
      orderBy: { createdAt: 'asc' },
    });
    return links.map((l) => l.parentUserId);
  }

  async function contactOf(studentId: string): Promise<string> {
    return (await harness.prisma.student.findUniqueOrThrow({ where: { id: studentId } }))
      .parentEmail;
  }

  function as(account: Account) {
    return harness.as(account);
  }
});
