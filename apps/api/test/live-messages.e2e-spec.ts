/**
 * Messages as they are lived: two people of a school with the page open, over
 * real connections to a listening server.
 */
import type { AddressInfo } from 'node:net';

import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { UserRole, type Tenant, type User } from '@prisma/client';
import { io, type Socket } from 'socket.io-client';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { AccountsHarness } from './support/accounts-harness';

interface Received {
  event: string;
  payload: { conversationId: string; message?: { id: string; body: string } };
}

/** An open page: what it was told, and why it was cut off. */
interface Page {
  socket: Socket;
  received: Received[];
  closed: string[];
}

const MESSAGES_PER_MINUTE = 30;
const EVENTS = ['message:new', 'message:read'];

describe('Live messages (e2e)', () => {
  let harness: AccountsHarness;
  let url: string;
  let school: Tenant;
  let teacher: User;
  let parent: User;
  let bystander: User;
  let conversationId: string;
  const open: Socket[] = [];

  beforeAll(async () => {
    harness = await AccountsHarness.start('live');
    const { port } = harness.app.getHttpServer().address() as AddressInfo;
    url = `http://127.0.0.1:${port}/messaging`;
  });

  afterAll(() => harness.stop());

  beforeEach(async () => {
    school = await harness.createSchool();
    teacher = await harness.createAccount(school.id, UserRole.TEACHER, { firstName: 'Sana' });
    parent = await harness.createAccount(school.id, UserRole.PARENT);
    bystander = await harness.createAccount(school.id, UserRole.PARENT);
    const { accessToken } = await harness.login(teacher);
    const res = await harness.http
      .post('/api/messaging/conversations')
      .auth(accessToken, { type: 'bearer' })
      .send({ recipientUserId: parent.id });
    expect(res.status).toBe(200);
    conversationId = res.body.id;
  });

  afterEach(() => {
    for (const socket of open.splice(0)) socket.disconnect();
  });

  /** Connects like the site does; rejects with the refusal of the server. */
  function openPage(token: string | undefined): Promise<Page> {
    const socket = io(url, {
      transports: ['websocket'],
      auth: { token },
      reconnection: false,
      forceNew: true,
    });
    open.push(socket);
    const page: Page = { socket, received: [], closed: [] };
    for (const event of EVENTS) {
      socket.on(event, (payload: Received['payload']) => page.received.push({ event, payload }));
    }
    socket.on('disconnect', (reason) => page.closed.push(reason));
    return new Promise((resolve, reject) => {
      socket.on('connect', () => resolve(page));
      socket.on('connect_error', reject);
    });
  }

  async function pageOf(user: User): Promise<Page> {
    return openPage((await harness.login(user)).accessToken);
  }

  function write(token: string, body: string) {
    return harness.http
      .post('/api/messaging/messages')
      .auth(token, { type: 'bearer' })
      .send({ conversationId, body });
  }

  function hasEnded({ closed }: Page) {
    return harness.eventually(
      () => closed,
      (reasons) => reasons.includes('io server disconnect'),
    );
  }

  it('shows a message at once to both people, and to nobody else', async () => {
    const [atTeacher, atParent, atBystander] = await Promise.all(
      [teacher, parent, bystander].map(pageOf),
    );
    const { accessToken } = await harness.login(teacher);

    const res = await write(accessToken, 'La sortie est maintenue.');

    expect(res.status).toBe(201);
    for (const page of [atTeacher!, atParent!]) {
      const [first] = await harness.eventually(
        () => page.received,
        (received) => received.length > 0,
      );
      expect(first).toMatchObject({
        event: 'message:new',
        payload: { conversationId, message: { id: res.body.id, body: 'La sortie est maintenue.' } },
      });
    }
    expect(atBystander!.received).toEqual([]);
  });

  it('tells the writer that the message was read', async () => {
    const atTeacher = await pageOf(teacher);
    const [writer, reader] = await Promise.all(
      [teacher, parent].map((user) => harness.login(user)),
    );
    await write(writer!.accessToken, 'Bonjour');

    await harness.http
      .post(`/api/messaging/conversations/${conversationId}/read`)
      .auth(reader!.accessToken, { type: 'bearer' })
      .expect(204);

    await harness.eventually(
      () => atTeacher.received.map(({ event }) => event),
      (events) => events.includes('message:read'),
    );
  });

  describe('who may connect', () => {
    it('refuses a visitor who is not signed in', async () => {
      await expect(openPage(undefined)).rejects.toMatchObject({ data: { status: 401 } });
      await expect(openPage('not-a-token')).rejects.toMatchObject({ data: { status: 401 } });
    });

    it('refuses an account closed since its token was issued', async () => {
      const { accessToken } = await harness.login(parent);
      await harness.prisma.user.update({
        where: { id: parent.id },
        data: { deletedAt: new Date() },
      });

      await expect(openPage(accessToken)).rejects.toMatchObject({ data: { status: 401 } });
    });

    it('refuses the accounts of Klasso, which have no school', async () => {
      const agent = await harness.createAccount(null, UserRole.COMMERCIAL);

      await expect(pageOf(agent)).rejects.toMatchObject({ data: { status: 403 } });
    });
  });

  describe('when the connection ends', () => {
    it('hangs up when the token does', async () => {
      const token = await harness.moduleRef.get(JwtService, { strict: false }).signAsync(
        { sub: parent.id, email: parent.email, tenantId: school.id, role: parent.role },
        {
          secret: harness.moduleRef.get(ConfigService).get<string>('jwt.accessSecret'),
          expiresIn: '1s',
        },
      );

      await hasEnded(await openPage(token));
    });

    it('hangs up on somebody whose access is taken away', async () => {
      const director = await harness.createAccount(school.id, UserRole.SCHOOL_ADMIN);
      const page = await pageOf(teacher);
      const { accessToken } = await harness.login(director);

      await harness.http
        .delete(`/api/users/teachers/${teacher.id}`)
        .auth(accessToken, { type: 'bearer' })
        .expect(204);

      await hasEnded(page);
    });

    it('hangs up on somebody who signs out', async () => {
      const { accessToken, refreshToken } = await harness.login(parent);
      const page = await openPage(accessToken);

      await harness.http.post('/api/auth/logout').send({ refreshToken }).expect(204);

      await hasEnded(page);
    });
  });

  describe('against a flood', () => {
    it('takes a limited number of messages a minute from one person', async () => {
      const [writer, other] = await Promise.all(
        [teacher, parent].map((user) => harness.login(user)),
      );
      for (let sent = 0; sent < MESSAGES_PER_MINUTE; sent += 1) {
        await write(writer!.accessToken, `Message ${sent}`).expect(201);
      }

      const refused = await write(writer!.accessToken, 'Un de trop');

      expect(refused.status).toBe(429);
      expect(refused.body).toMatchObject({ code: 'RATE_LIMITED' });
      await write(other!.accessToken, 'Je peux répondre').expect(201);
    });

    it('writes once to the other person about messages that follow each other', async () => {
      const [writer, reader] = await Promise.all(
        [teacher, parent].map((user) => harness.login(user)),
      );
      const news = () => harness.prisma.notification.count({ where: { userId: parent.id } });

      await write(writer!.accessToken, 'Bonjour').expect(201);
      await write(writer!.accessToken, 'Avez-vous reçu le mot ?').expect(201);
      await write(writer!.accessToken, 'Merci').expect(201);
      await harness.eventually(news, (count) => count > 0);
      await harness.http
        .post(`/api/messaging/conversations/${conversationId}/read`)
        .auth(reader!.accessToken, { type: 'bearer' })
        .expect(204);
      await write(writer!.accessToken, 'À demain').expect(201);

      const mails = await harness.eventually(
        () => harness.mailsTo(parent.email),
        (sent) => sent.length > 1,
      );
      expect(await news()).toBe(2);
      expect(mails).toHaveLength(2);
    });

    it('takes nothing from a closed account whose token still lasts', async () => {
      const { accessToken } = await harness.login(teacher);
      await harness.prisma.user.update({
        where: { id: teacher.id },
        data: { deletedAt: new Date() },
      });

      await write(accessToken, 'Encore moi').expect(401);
    });
  });
});
