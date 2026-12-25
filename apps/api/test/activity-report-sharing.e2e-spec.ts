/**
 * Activity reports e2e: the parents of those who took part are told once, each
 * copy names only the children of its reader, and no address from outside our
 * storage is ever kept or opened.
 *
 * Requires the same env as the other e2e specs (DATABASE_URL, JWT_*_SECRET, migrations).
 */
import { ConfigService } from '@nestjs/config';
import { createId } from '@paralleldrive/cuid2';
import { UserRole, type Activity, type Class, type Student, type User } from '@prisma/client';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { ActivityReportPdfService } from '../src/activities/activity-report-pdf.service';
import { ReportPhotosService } from '../src/activities/photos/report-photos.service';
import { R2Service } from '../src/common/r2/r2.service';
import { NotificationFanoutService } from '../src/notifications/notification-fanout.service';
import { AccountsHarness } from './support/accounts-harness';
import { as, ClassroomFixtures } from './support/classroom-fixtures';

const PUBLIC_URL = 'https://assets.example.test';
const REPORT = { title: 'Une belle journée', summary: 'Les enfants ont adoré.' };

describe('Report of an activity, shared with the parents (e2e)', () => {
  let harness: AccountsHarness;
  let school: ClassroomFixtures;

  let mother: User;
  let father: User;
  let teacherToken: string;
  let motherToken: string;
  let strangerToken: string;

  let nursery: Class;
  let lina: Student;
  let brother: Student;
  let omar: Student;

  const render = vi.fn();
  const readPhotos = vi.fn();

  beforeAll(async () => {
    harness = await AccountsHarness.start('activity-sharing');
    const { id } = await harness.createSchool({ timezone: 'Africa/Tunis' });
    school = new ClassroomFixtures(harness, id);
    const otherSchool = await harness.createSchool();
    const tokenOf = async (user: User) => (await harness.login(user)).accessToken;
    teacherToken = await tokenOf(await harness.createAccount(school.tenantId, UserRole.TEACHER));
    mother = await harness.createAccount(school.tenantId, UserRole.PARENT);
    motherToken = await tokenOf(mother);
    father = await harness.createAccount(school.tenantId, UserRole.PARENT);
    strangerToken = await tokenOf(
      await harness.createAccount(otherSchool.id, UserRole.SCHOOL_ADMIN),
    );

    nursery = await school.createClass('Petite section');
    lina = await school.createPupil(nursery, { firstName: 'Lina', lastName: 'Bouzid' });
    brother = await school.createPupil(nursery, { firstName: 'Sami', lastName: 'Bouzid' });
    omar = await school.createPupil(nursery, { firstName: 'Omar', lastName: 'Ayari' });
    await school.linkParent(mother.id, lina.id, brother.id);
    await school.linkParent(father.id, omar.id);

    const config = harness.moduleRef.get(ConfigService);
    const read = config.get.bind(config);
    vi.spyOn(config, 'get').mockImplementation((key: string, fallback?: unknown) =>
      key === 'r2.publicUrl' ? PUBLIC_URL : read(key, fallback),
    );
    const storage = harness.moduleRef.get(R2Service);
    vi.spyOn(storage, 'signedPutUrl').mockResolvedValue('https://storage.example.test/signed');
    const pdf = harness.moduleRef.get(ActivityReportPdfService);
    vi.spyOn(pdf, 'render').mockImplementation(render);
    const photos = harness.moduleRef.get(ReportPhotosService);
    vi.spyOn(photos, 'read').mockImplementation(readPhotos);
  });

  beforeEach(() => {
    render.mockReset().mockResolvedValue(Buffer.from('%PDF-1.4'));
    readPhotos.mockReset().mockResolvedValue([]);
  });

  afterEach(async () => {
    await harness.prisma.notification.deleteMany({ where: { tenantId: school.tenantId } });
  });

  afterAll(async () => {
    vi.restoreAllMocks();
    await school.removePupils();
    await harness.stop();
  });

  const createActivity = async (name: string, ...pupils: Student[]): Promise<Activity> => {
    const activity = await harness.prisma.activity.create({
      data: {
        id: createId(),
        tenantId: school.tenantId,
        name,
        classId: nursery.id,
        // Half past midnight in Tunisia, still the day before in universal time.
        scheduledAt: new Date('2026-10-13T23:30:00Z'),
      },
    });
    await harness.prisma.activityParticipation.createMany({
      data: pupils.map(({ id: studentId }) => ({
        id: createId(),
        tenantId: school.tenantId,
        activityId: activity.id,
        studentId,
      })),
    });
    return activity;
  };

  const write = (activity: Activity, report: object = {}, token = teacherToken) =>
    as(token, harness.http.post(`/api/activities/${activity.id}/report`)).send({
      ...REPORT,
      ...report,
    });

  const openPdf = (activity: Activity, token: string) =>
    as(token, harness.http.get(`/api/activities/${activity.id}/report/pdf`));

  const photoOf = (activity: Activity, name = 'photo1.jpg') =>
    `${PUBLIC_URL}/activity-reports/${school.tenantId}/${activity.id}/${name}`;

  const foreign = 'http://127.0.0.1:4000/internal.png';

  /** As it may have been written before the addresses were checked. */
  const storeReport = (activity: Activity, photoUrls: string[]) =>
    harness.prisma.activityReport.create({
      data: {
        id: createId(),
        tenantId: school.tenantId,
        activityId: activity.id,
        ...REPORT,
        photoUrls,
        generatedById: mother.id,
      },
    });

  /** What an account was told about, once every notice scheduled so far has left. */
  let markers = 0;
  const toldAbout = async (user: User): Promise<string[]> => {
    markers += 1;
    const marker = `Repère ${markers}`;
    await write(await createActivity(marker, lina, omar)).expect(201);
    const notices = await harness.eventually(
      () => school.noticesOf(user.id),
      (all) => all.some(({ title }) => title.endsWith(marker)),
    );
    return notices.map(({ title }) => title).filter((title) => !title.includes('Repère'));
  };

  describe('notices', () => {
    it('are sent once to each parent, however many times the report is saved', async () => {
      const outing = await createActivity('Sortie au zoo', lina, brother, omar);

      await write(outing).expect(201);
      await write(outing, { summary: 'Faute corrigée.' }).expect(201);
      await write(outing, { visibleToParent: false }).expect(201);
      await write(outing, { visibleToParent: true }).expect(201);

      expect(await toldAbout(mother)).toEqual(['Rapport : Sortie au zoo']);
      expect(await toldAbout(father)).toEqual(['Rapport : Sortie au zoo']);
    });

    it('leave only when the report is shown to the parents', async () => {
      const outing = await createActivity('Sortie cachée', lina);

      await write(outing, { visibleToParent: false }).expect(201);
      expect(await toldAbout(mother)).toEqual([]);

      await write(outing, { visibleToParent: true }).expect(201);
      expect(await toldAbout(mother)).toEqual(['Rapport : Sortie cachée']);
    });

    it('never leave because of the text "false"', async () => {
      const outing = await createActivity('Sortie ambiguë', lina);

      await write(outing, { visibleToParent: 'false' }).expect(400);

      expect(await toldAbout(mother)).toEqual([]);
    });

    it('are not waited for by the teacher', async () => {
      const outing = await createActivity('Sortie en forêt', lina);
      const fanout = harness.moduleRef.get(NotificationFanoutService);
      const neverSent = vi
        .spyOn(fanout, 'fanoutActivityReport')
        .mockReturnValue(new Promise(() => undefined));

      await write(outing).expect(201);

      await harness.eventually(
        () => neverSent.mock.calls.map(([, , name]) => name),
        (names) => names.includes(outing.name),
      );
      neverSent.mockRestore();
    });

    it('reach the parents of those added after the report was shown', async () => {
      const outing = await createActivity('Sortie complétée', lina);
      await write(outing).expect(201);

      await as(teacherToken, harness.http.post(`/api/activities/${outing.id}/participations`))
        .send({ studentId: omar.id })
        .expect(201);

      expect(await toldAbout(father)).toEqual(['Rapport : Sortie complétée']);
      expect(await toldAbout(mother)).toEqual(['Rapport : Sortie complétée']);
    });

    it('leave alone the family of a pupil who has left the school', async () => {
      const gone = await school.createPupil(nursery, { deletedAt: new Date() });
      await school.linkParent(father.id, gone.id);
      const outing = await createActivity('Sortie sans lui', lina, gone);

      await write(outing).expect(201);

      expect(await toldAbout(father)).toEqual([]);
      expect(await toldAbout(mother)).toEqual(['Rapport : Sortie sans lui']);
    });
  });

  describe('the PDF', () => {
    it('names only the children of the parent who opens it', async () => {
      const outing = await createActivity('Sortie nommée', lina, omar);
      await write(outing).expect(201);

      await openPdf(outing, motherToken).expect(200);
      await openPdf(outing, teacherToken).expect(200);

      expect(render.mock.calls.map(([props]) => props)).toEqual([
        expect.objectContaining({ participants: ['Lina Bouzid'], participantCount: 2 }),
        expect.objectContaining({
          participants: ['Omar Ayari', 'Lina Bouzid'],
          participantCount: 2,
        }),
      ]);
    });

    it('gives the day of the school', async () => {
      const outing = await createActivity('Sortie nocturne', lina);
      await write(outing).expect(201);

      await openPdf(outing, teacherToken).expect(200);

      expect(render).toHaveBeenCalledWith(expect.objectContaining({ date: '14 octobre 2026' }));
    });

    it('opens no address from elsewhere, even one stored before they were checked', async () => {
      const outing = await createActivity('Sortie piégée', lina);
      await storeReport(outing, [foreign, '/etc/hostname', photoOf(outing)]);

      await openPdf(outing, teacherToken).expect(200);

      expect(readPhotos.mock.calls).toEqual([[[photoOf(outing)]]]);
    });

    it('prints twenty photos at most, and says how many it leaves out', async () => {
      const outing = await createActivity('Sortie mitraillée avant la règle', lina);
      const addresses = Array.from({ length: 23 }, (_, i) => photoOf(outing, `photo${i}.jpg`));
      await storeReport(outing, addresses);
      const readable = Array.from({ length: 18 }, () => Buffer.from('photo'));
      readPhotos.mockResolvedValue(readable);

      await openPdf(outing, teacherToken).expect(200);

      expect(readPhotos.mock.calls).toEqual([[addresses.slice(0, 20)]]);
      expect(render).toHaveBeenCalledWith(
        expect.objectContaining({ photos: readable, photosLeftOut: 5 }),
      );
    });

    it('is refused as long as the report is hidden, and to those who did not take part', async () => {
      const hidden = await createActivity('Sortie secrète', lina);
      await write(hidden, { visibleToParent: false }).expect(201);
      const missed = await createActivity('Sortie manquée', omar);
      await write(missed).expect(201);

      const early = await openPdf(hidden, motherToken).expect(403);
      const absent = await openPdf(missed, motherToken).expect(403);

      expect(early.body.code).toBe('REPORT_NOT_VISIBLE');
      expect(absent.body.code).toBe('CHILD_NOT_PARTICIPANT');
      for (const { id } of [hidden, missed]) {
        const res = await as(motherToken, harness.http.get(`/api/activities/${id}/report`)).expect(
          200,
        );
        expect(res.text).toBe('');
      }
    });
  });

  describe('photos', () => {
    it('are accepted at the address given for them', async () => {
      const outing = await createActivity('Sortie en images', lina);

      const slot = await as(
        teacherToken,
        harness.http.post(`/api/activities/${outing.id}/report/photo-upload-url`),
      )
        .send({ contentType: 'image/png', size: 184_320 })
        .expect(201);
      const saved = await write(outing, { photoUrls: [slot.body.finalUrl] }).expect(201);

      expect(saved.body.photoUrls).toEqual([slot.body.finalUrl]);
    });

    it.each([
      ['an internal service', () => 'http://127.0.0.1:4000/a.png'],
      ['a file of the server', () => '/etc/hostname'],
      ['the photos of another activity', () => `${PUBLIC_URL}/activity-reports/x/y/a.png`],
    ])('are refused when they come from %s', async (_what, address) => {
      const outing = await createActivity('Sortie douteuse', lina);

      const res = await write(outing, { photoUrls: [address()] }).expect(400);

      expect(res.body.code).toBe('PHOTO_URL_FORBIDDEN');
    });

    it.each([
      ['sent again', { photoUrls: [foreign] }],
      ['not mentioned', {}],
    ])('are checked again on every correction, stored ones too (%s)', async (_what, change) => {
      const outing = await createActivity('Sortie corrigée', lina);
      await storeReport(outing, [foreign, photoOf(outing)]);

      const res = await write(outing, { title: 'Titre corrigé', ...change }).expect(400);
      const saved = await write(outing, { photoUrls: [photoOf(outing)] }).expect(201);

      expect(res.body.code).toBe('PHOTO_URL_FORBIDDEN');
      expect(saved.body.photoUrls).toEqual([photoOf(outing)]);
    });

    it('are twenty at most', async () => {
      const outing = await createActivity('Sortie mitraillée', lina);
      const photoUrls = Array.from({ length: 21 }, (_, i) => photoOf(outing, `photo${i}.jpg`));

      await write(outing, { photoUrls }).expect(400);
    });

    it('get a place only in the activities of the school', async () => {
      const outing = await createActivity('Sortie privée', lina);

      await as(
        strangerToken,
        harness.http.post(`/api/activities/${outing.id}/report/photo-upload-url`),
      )
        .send({ contentType: 'image/png', size: 184_320 })
        .expect(404);
      await write(outing, {}, strangerToken).expect(404);
    });
  });

  it('is read only in the activities of the school', async () => {
    const outing = await createActivity('Sortie sans rapport', lina);
    const read = (id: string, token: string) =>
      as(token, harness.http.get(`/api/activities/${id}/report`));

    const none = await read(outing.id, teacherToken).expect(200);
    const elsewhere = await read(outing.id, strangerToken).expect(404);
    const unknown = await read('no-such-activity', teacherToken).expect(404);

    expect(none.text).toBe('');
    expect([elsewhere.body.code, unknown.body.code]).toEqual([
      'ACTIVITY_NOT_FOUND',
      'ACTIVITY_NOT_FOUND',
    ]);
  });

  it('keeps the trace of who corrected the report, without its text', async () => {
    const outing = await createActivity('Sortie relue', lina);
    await write(outing, { visibleToParent: false }).expect(201);

    await write(outing, { summary: 'Autre texte.', visibleToParent: true }).expect(201);

    const trace = await harness.prisma.auditLog.findFirst({
      where: {
        tenantId: school.tenantId,
        action: 'activity_report.updated',
        metadata: { path: ['activityId'], equals: outing.id },
      },
    });
    expect(trace?.metadata).toMatchObject({
      fields: ['visibleToParent', 'summary'],
      values: { visibleToParent: { from: false, to: true } },
    });
    expect(JSON.stringify(trace?.metadata)).not.toContain('Autre texte');
  });
});
