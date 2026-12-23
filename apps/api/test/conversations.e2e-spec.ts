/**
 * Who may write to whom, and what each finds in their messages. A family writes
 * to the direction and to the teachers of its children: it can neither reach
 * the other families, nor learn the e-mail address of anybody.
 */
import { createId } from '@paralleldrive/cuid2';
import { type Class, type Tenant, UserRole } from '@prisma/client';
import type { Response } from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { type Account, SchoolHarness } from './support/school-harness';

const { PARENT, SCHOOL_ADMIN, STAFF, TEACHER } = UserRole;
const CONVERSATIONS = '/api/messaging/conversations';
const CONTACTS = '/api/messaging/contacts';

describe('Conversations (e2e)', () => {
  let harness: SchoolHarness;
  let school: Tenant;
  let schoolClass: Class;
  let direction: Account;
  let teacher: Account;
  let parent: Account;

  beforeAll(async () => {
    harness = await SchoolHarness.start('conversations');
  });

  afterAll(() => harness.stop());

  beforeEach(async () => {
    school = await harness.openSchool();
    schoolClass = await harness.addClass(school);
    direction = await harness.account(school, SCHOOL_ADMIN, person('Nadia', 'Zribi'));
    teacher = await harness.account(school, TEACHER, person('Amel', 'Trabelsi'));
    parent = await harness.account(school, PARENT, person('Sami', 'Gharbi'));
    await harness.assignTeacher(teacher, schoolClass);
    const child = await harness.addPupil(school, schoolClass, person('Lina', 'Gharbi'));
    await harness.linkParent(parent, child);
  });

  const person = (firstName: string, lastName: string) => ({ firstName, lastName });

  const writeTo = (from: Account, to: string): Promise<Response> =>
    harness.as(from).post(CONVERSATIONS).send({ recipientUserId: to }).then();

  async function openedBetween(from: Account, to: Account): Promise<string> {
    const { status, body } = await writeTo(from, to.user.id);
    expect(status).toBe(200);
    return body.id;
  }

  async function send(from: Account, conversationId: string, body: string): Promise<Response> {
    return harness.as(from).post('/api/messaging/messages').send({ conversationId, body });
  }

  const leave = ({ user }: Account) =>
    harness.prisma.user.update({ where: { id: user.id }, data: { deletedAt: new Date() } });

  describe('starting one', () => {
    it('lets a family write to the direction and to the teachers of its children', async () => {
      expect((await writeTo(parent, direction.user.id)).status).toBe(200);
      expect((await writeTo(parent, teacher.user.id)).status).toBe(200);
    });

    it.each([PARENT, STAFF, TEACHER])(
      'answers a family looking for another %s as if there was nobody',
      async (role) => {
        const stranger = await harness.account(school, role);

        const refused = await writeTo(parent, stranger.user.id);
        const nobody = await writeTo(parent, 'nobody');

        expect(refused.status).toBe(404);
        expect(refused.body).toEqual(nobody.body);
      },
    );

    it('stops at the classes of today: neither a pupil who left, nor a closed class', async () => {
      const [former, closed] = [
        await harness.account(school, TEACHER),
        await harness.account(school, TEACHER),
      ];
      const formerClass = await harness.addClass(school, { name: 'CE1-A' });
      const closedClass = await harness.addClass(school, {
        name: 'CE1-B',
        deletedAt: new Date(),
      });
      await harness.assignTeacher(former, formerClass);
      await harness.assignTeacher(closed, closedClass);
      await harness.linkParent(
        parent,
        await harness.addPupil(school, formerClass, { status: 'ALUMNI' }),
      );
      await harness.linkParent(parent, await harness.addPupil(school, closedClass));

      expect((await writeTo(parent, former.user.id)).status).toBe(404);
      expect((await writeTo(parent, closed.user.id)).status).toBe(404);
    });

    it('lets a family go on with whoever wrote to it first', async () => {
      const office = await harness.account(school, STAFF);
      const started = await openedBetween(office, parent);

      expect(await openedBetween(parent, office)).toBe(started);
    });

    it.each([TEACHER, STAFF, SCHOOL_ADMIN])('lets a %s write to a family', async (role) => {
      const author = await harness.account(school, role);

      expect((await writeTo(author, parent.user.id)).status).toBe(200);
    });

    it('opens a single one when both write at the same moment', async () => {
      const answers = await Promise.all(
        Array.from({ length: 4 }).flatMap(() => [
          writeTo(parent, teacher.user.id),
          writeTo(teacher, parent.user.id),
        ]),
      );

      expect(new Set(answers.map(({ body }) => body.id)).size).toBe(1);
      expect(await harness.prisma.conversation.count({ where: { tenantId: school.id } })).toBe(1);
    });
  });

  describe('looking for somebody to write to', () => {
    const contactsOf = async (reader: Account, query = '') => {
      const { status, body } = await harness.as(reader).get(`${CONTACTS}${query}`);
      expect(status).toBe(200);
      return body as {
        items: Array<{ userId: string; firstName: string; about: string[] }>;
        total: number;
      };
    };
    const names = ({ items }: Awaited<ReturnType<typeof contactsOf>>) =>
      items.map(({ firstName }) => firstName);

    it('gives a family the direction and the teachers of its children, with their class', async () => {
      await harness.account(school, TEACHER, person('Une', 'Inconnue'));
      await harness.account(school, STAFF);

      const { items, total } = await contactsOf(parent);

      expect(items).toEqual([
        {
          id: direction.user.id,
          userId: direction.user.id,
          ...person('Nadia', 'Zribi'),
          role: SCHOOL_ADMIN,
          about: [],
        },
        {
          id: teacher.user.id,
          userId: teacher.user.id,
          ...person('Amel', 'Trabelsi'),
          role: TEACHER,
          about: ['CP-A'],
        },
      ]);
      expect(total).toBe(2);
    });

    it('never gives an e-mail address, to anybody', async () => {
      await openedBetween(teacher, parent);

      for (const reader of [parent, teacher, direction]) {
        const contacts = await contactsOf(reader);
        const conversations = await harness.as(reader).get(CONVERSATIONS);
        expect(JSON.stringify([contacts, conversations.body])).not.toContain('@');
      }
    });

    it('finds a family by the name of its child, without the accents', async () => {
      const other = await harness.account(school, PARENT, person('Hédi', 'Ayari'));
      const child = await harness.addPupil(school, schoolClass, person('Élyès', 'Mansour'));
      await harness.linkParent(other, child);

      const found = await contactsOf(teacher, '?search=mansour%20elyes&page=1');

      expect(found.items).toEqual([
        expect.objectContaining({ userId: other.user.id, about: ['Élyès Mansour'] }),
      ]);
      expect(names(await contactsOf(teacher, '?search=hedi&page=1'))).toEqual(['Hédi']);
    });

    it('gives them page by page, the direction first, then by name', async () => {
      await harness.account(school, PARENT, person('Zied', 'Ayari'));

      const first = await contactsOf(teacher, '?page=1&pageSize=2');
      const second = await contactsOf(teacher, '?page=2&pageSize=2');

      expect(first.total).toBe(3);
      expect([...names(first), ...names(second)]).toEqual(['Nadia', 'Zied', 'Sami']);
    });

    it('leaves out closed accounts, and the people of another school', async () => {
      const elsewhere = await harness.openSchool();
      await harness.account(elsewhere, SCHOOL_ADMIN, person('Une', 'Autre'));
      await leave(teacher);

      expect(names(await contactsOf(parent))).toEqual(['Nadia']);
      expect(names(await contactsOf(direction))).toEqual(['Sami']);
    });
  });

  describe('the list', () => {
    const listOf = async (reader: Account, query = '') => {
      const { status, body } = await harness.as(reader).get(`${CONVERSATIONS}${query}`);
      expect(status).toBe(200);
      return body;
    };

    it('shows the last message of each, and counts all those not read yet', async () => {
      const withTeacher = await openedBetween(teacher, parent);
      const withDirection = await openedBetween(direction, parent);
      await send(parent, withTeacher, 'Bonjour');
      await send(teacher, withTeacher, 'La sortie est annulée');
      await send(teacher, withTeacher, 'Elle aura lieu jeudi');
      await send(direction, withDirection, 'Le dossier est complet');

      const { items, total } = await listOf(parent);

      expect(total).toBe(2);
      expect(items).toEqual([
        expect.objectContaining({
          id: withDirection,
          unreadCount: 1,
          lastMessage: expect.objectContaining({ body: 'Le dossier est complet' }),
        }),
        expect.objectContaining({
          id: withTeacher,
          unreadCount: 2,
          lastMessage: expect.objectContaining({
            body: 'Elle aura lieu jeudi',
            senderId: teacher.user.id,
          }),
        }),
      ]);
      const [mine] = (await listOf(teacher)).items;
      expect(mine.unreadCount).toBe(1);
    });

    it('counts nothing more once they are read, nor what the reader wrote', async () => {
      const id = await openedBetween(teacher, parent);
      await send(teacher, id, 'Bonjour');

      await harness.as(parent).post(`${CONVERSATIONS}/${id}/read`).expect(204);
      await send(parent, id, 'Merci');

      expect((await listOf(parent)).items[0].unreadCount).toBe(0);
    });

    it('gives the older ones on the next page, even one where nothing was written', async () => {
      const older = await openedBetween(teacher, parent);
      const newer = await openedBetween(direction, parent);

      const first = await listOf(parent, '?page=1&pageSize=1');
      const second = await listOf(parent, '?page=2&pageSize=1');

      expect([first.items[0].id, second.items[0].id, second.total]).toEqual([newer, older, 2]);
      expect(second.items[0].lastMessage).toBeUndefined();
    });

    it('gives one by its address, to the two people it is between', async () => {
      const id = await openedBetween(teacher, parent);
      const neighbour = await harness.account(school, PARENT);
      const elsewhere = await harness.account(await harness.openSchool(), SCHOOL_ADMIN);

      const found = await harness.as(parent).get(`${CONVERSATIONS}/${id}`).expect(200);

      expect(found.body.participants).toContainEqual({
        userId: teacher.user.id,
        ...person('Amel', 'Trabelsi'),
        role: TEACHER,
        active: true,
      });
      await harness.as(neighbour).get(`${CONVERSATIONS}/${id}`).expect(403);
      await harness.as(elsewhere).get(`${CONVERSATIONS}/${id}`).expect(404);
    });

    it('lets nobody else read or write in it', async () => {
      const id = await openedBetween(teacher, parent);
      const neighbour = await harness.account(school, PARENT);
      const elsewhere = await harness.account(await harness.openSchool(), SCHOOL_ADMIN);

      for (const [stranger, status] of [
        [neighbour, 403],
        [elsewhere, 404],
      ] as const) {
        expect((await send(stranger, id, 'Bonjour')).status).toBe(status);
        await harness.as(stranger).get(`${CONVERSATIONS}/${id}/messages`).expect(status);
        await harness.as(stranger).post(`${CONVERSATIONS}/${id}/read`).expect(status);
      }
      expect(await harness.prisma.message.count({ where: { conversationId: id } })).toBe(0);
    });
  });

  describe('with somebody who has left the school', () => {
    it('says so, and refuses a message that nobody would read', async () => {
      const id = await openedBetween(teacher, parent);
      await send(teacher, id, 'Bonjour');
      await leave(teacher);

      const [conversation] = (await harness.as(parent).get(CONVERSATIONS)).body.items;
      const refused = await send(parent, id, 'Lina est malade');

      const other = conversation.participants.find(
        ({ userId }: { userId: string }) => userId === teacher.user.id,
      );
      expect(other.active).toBe(false);
      expect(refused.status).toBe(400);
      expect(refused.body.code).toBe('RECIPIENT_INACTIVE');
      expect(refused.body.message).toContain("n'est plus dans l'établissement");
      const history = await harness.as(parent).get(`${CONVERSATIONS}/${id}/messages`);
      expect(history.body.items).toHaveLength(1);
    });
  });

  describe('the messages before', () => {
    it('skips none of those written in the same instant', async () => {
      const conversationId = await openedBetween(teacher, parent);
      const createdAt = new Date('2026-10-05T08:00:00.000Z');
      await harness.prisma.message.createMany({
        data: Array.from({ length: 5 }, (_, index) => ({
          id: createId(),
          tenantId: school.id,
          conversationId,
          senderId: teacher.user.id,
          body: `Message ${index}`,
          createdAt,
        })),
      });

      const seen: string[] = [];
      let before = '';
      for (let page = 0; page < 3; page++) {
        const { body } = await harness
          .as(parent)
          .get(`${CONVERSATIONS}/${conversationId}/messages?limit=2${before}`);
        seen.unshift(...body.items.map((message: { body: string }) => message.body));
        before = `&before=${body.items[0].id}`;
        expect(body.hasMore).toBe(page < 2);
      }

      expect([...seen].sort()).toEqual([0, 1, 2, 3, 4].map((index) => `Message ${index}`));
    });
  });
});
