/**
 * Telling people about an announcement: those it is for, when its time comes, and
 * a single time whatever happens afterwards.
 */
import { createId } from '@paralleldrive/cuid2';
import {
  type AnnouncementAudience,
  type Notification,
  type Tenant,
  UserRole,
} from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { AnnouncementPublisher } from '../src/announcements/announcement-publisher.service';
import { type Account, SchoolHarness } from './support/school-harness';

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

const inDays = (days: number): Date => new Date(Date.now() + days * DAY_MS);

describe('Telling people about an announcement (e2e)', () => {
  let harness: SchoolHarness;
  let publisher: AnnouncementPublisher;
  let school: Tenant;
  let direction: Account;
  let teacher: Account;
  let staff: Account;
  let mother: Account;
  let father: Account;

  beforeAll(async () => {
    harness = await SchoolHarness.start('publication');
    publisher = harness.accounts.moduleRef.get(AnnouncementPublisher, { strict: false });
    school = await harness.openSchool({ timezone: 'Africa/Tunis' });
    direction = await harness.account(school, UserRole.SCHOOL_ADMIN);
    teacher = await harness.account(school, UserRole.TEACHER);
    staff = await harness.account(school, UserRole.STAFF);
    mother = await harness.account(school, UserRole.PARENT);
    father = await harness.account(school, UserRole.PARENT);
  });

  afterAll(async () => {
    await harness.stop();
  });

  const publish = async (
    by: Account,
    data: { title: string; audience: AnnouncementAudience; publishAt?: Date },
  ) => {
    const { body } = await harness
      .as(by)
      .post('/api/announcements')
      .send({ body: 'Tous les détails sont dans ce message.', ...data })
      .expect(201);
    return body as { id: string };
  };

  const correct = (id: string, change: object) =>
    harness.as(direction).patch(`/api/announcements/${id}`).send(change).expect(200);

  /** Who has the announcement in their list of notifications. */
  const toldOf = async (title: string): Promise<string[]> => {
    const rows = await harness.prisma.notification.findMany({
      where: { tenantId: school.id, title: { contains: title } },
    });
    return rows.map(({ userId }: Notification) => userId).sort();
  };

  const eventuallyToldOf = (title: string, readers: number): Promise<string[]> =>
    harness.accounts.eventually(
      () => toldOf(title),
      (told) => told.length >= readers,
    );

  const mailsAbout = (title: string): string[] =>
    harness.accounts.outbox
      .filter(({ subject }) => subject.includes(title))
      .map(({ to }) => to)
      .sort();

  const eventuallyMailedAbout = (title: string, readers: number): Promise<string[]> =>
    harness.accounts.eventually(
      () => mailsAbout(title),
      (mailed) => mailed.length >= readers,
    );

  const ids = (...accounts: Account[]): string[] => accounts.map(({ user }) => user.id).sort();
  const addresses = (...accounts: Account[]): string[] =>
    accounts.map(({ user }) => user.email).sort();

  it('tells those it is for at once, except its author', async () => {
    await publish(teacher, { title: 'Sortie au zoo', audience: 'ALL' });
    await publish(direction, { title: 'Réunion de parents', audience: 'PARENTS' });

    expect(await eventuallyToldOf('Sortie au zoo', 4)).toEqual(
      ids(direction, staff, mother, father),
    );
    expect(await eventuallyToldOf('Réunion de parents', 2)).toEqual(ids(mother, father));
    expect(await eventuallyMailedAbout('Réunion de parents', 2)).toEqual(addresses(mother, father));
  });

  it('tells nobody before the day it is planned for, then everybody a single time', async () => {
    await publish(direction, {
      title: 'Kermesse',
      audience: 'PARENTS',
      publishAt: inDays(2),
    });
    // Published after it: once this one has been told, the first would have been too.
    await publish(direction, { title: 'Témoin', audience: 'STAFF' });
    await eventuallyToldOf('Témoin', 1);
    await publisher.announceDue();
    expect(await toldOf('Kermesse')).toEqual([]);

    const itsDay = inDays(2.1);
    await Promise.all([publisher.announceDue(itsDay), publisher.announceDue(itsDay)]);
    await publisher.announceDue(itsDay);

    expect(await toldOf('Kermesse')).toEqual(ids(mother, father));
    await eventuallyMailedAbout('Kermesse', 2);
    await publish(direction, { title: 'Second témoin', audience: 'STAFF' });
    await eventuallyMailedAbout('Second témoin', 1);
    expect(mailsAbout('Kermesse')).toEqual(addresses(mother, father));
  });

  it('does not tell again when it is corrected', async () => {
    const { id } = await publish(direction, { title: 'Photo de classe', audience: 'STAFF' });
    await eventuallyToldOf('Photo de classe', 1);

    await correct(id, { body: 'À 10 h, dans la cour.', audience: 'ALL' });
    await publisher.announceDue();

    expect(await toldOf('Photo de classe')).toEqual(ids(staff));
  });

  it('tells as soon as a planned one is brought forward', async () => {
    const { id } = await publish(direction, {
      title: 'Conseil de classe',
      audience: 'TEACHERS',
      publishAt: inDays(5),
    });

    await correct(id, { publishAt: new Date(Date.now() - HOUR_MS).toISOString() });

    expect(await eventuallyToldOf('Conseil de classe', 1)).toEqual(ids(teacher));
  });

  it('never tells about one deleted before its day', async () => {
    const { id } = await publish(direction, {
      title: 'Sortie annulée',
      audience: 'ALL',
      publishAt: inDays(1),
    });
    await harness.as(direction).delete(`/api/announcements/${id}`).expect(204);

    await publisher.announceDue(inDays(1.1));

    expect(await toldOf('Sortie annulée')).toEqual([]);
  });

  it('leaves alone what was announced before this rule existed', async () => {
    await harness.prisma.announcement.create({
      data: {
        id: createId(),
        tenantId: school.id,
        authorId: direction.user.id,
        title: 'Rentrée des classes',
        body: 'Déjà annoncée le jour où elle a été écrite.',
        publishAt: new Date(Date.now() - HOUR_MS),
      },
    });

    await publisher.announceDue();

    expect(await toldOf('Rentrée des classes')).toEqual([]);
  });

  it('forgets nobody because an account was closed, and tells nothing to that one', async () => {
    const gone = await harness.account(school, UserRole.TEACHER, { deletedAt: null });
    await harness.prisma.user.update({
      where: { id: gone.user.id },
      data: { deletedAt: new Date() },
    });

    await publish(direction, { title: 'Emploi du temps', audience: 'TEACHERS' });

    expect(await eventuallyToldOf('Emploi du temps', 1)).toEqual(ids(teacher));
  });

  it('stays inside each school', async () => {
    const elsewhere = await harness.openSchool();
    const otherDirection = await harness.account(elsewhere, UserRole.SCHOOL_ADMIN);
    const otherParent = await harness.account(elsewhere, UserRole.PARENT);
    await publish(otherDirection, {
      title: 'Ailleurs',
      audience: 'ALL',
      publishAt: inDays(1),
    });

    await publisher.announceDue(inDays(1.1));

    const told = await harness.prisma.notification.findMany({
      where: { title: { contains: 'Ailleurs' } },
    });
    expect(told.map(({ userId, tenantId }) => ({ userId, tenantId }))).toEqual([
      { userId: otherParent.user.id, tenantId: elsewhere.id },
    ]);
  });

  it('keeps a trace of when it was written and announced', async () => {
    const traces = await harness.traces(school, 'announcement.');

    expect(traces.map(({ action }) => action)).toContain('announcement.created');
    expect(traces.find(({ action }) => action === 'announcement.announced')?.metadata).toEqual({
      announcementId: expect.any(String),
      readers: expect.any(Number),
    });
  });
});
