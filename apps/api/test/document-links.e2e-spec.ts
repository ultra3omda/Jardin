/**
 * A PDF shown by the browser of a phone. The app cannot send its token along,
 * so it asks for an address that opens this one document, for a few minutes.
 *
 * Requires the same env as the other e2e specs (DATABASE_URL, JWT_*_SECRET, migrations).
 */
import { JwtService } from '@nestjs/jwt';
import { createId } from '@paralleldrive/cuid2';
import type { Student, User } from '@prisma/client';
import type { Response } from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { ActivityReportPdfService } from '../src/activities/activity-report-pdf.service';
import { BulletinPdfService } from '../src/bulletins/bulletin-pdf.service';
import { AccountsHarness } from './support/accounts-harness';
import { Gradebook } from './support/gradebook';

const PDF = Buffer.from('%PDF-1.7 a document');
const MINUTE_MS = 60_000;

describe('Documents opened by a link (e2e)', () => {
  let harness: AccountsHarness;
  let book: Gradebook;
  let pupil: Student;
  let parent: User;
  let card: string;

  beforeAll(async () => {
    harness = await AccountsHarness.start('document-links');
    vi.spyOn(harness.moduleRef.get(BulletinPdfService), 'render').mockResolvedValue(PDF);
    vi.spyOn(harness.moduleRef.get(ActivityReportPdfService), 'render').mockResolvedValue(PDF);
  });

  beforeEach(async () => {
    book = await Gradebook.open(harness);
    const klass = await book.addClass('CP-A');
    const test = await book.addTest(klass, await book.addSubject('Mathématiques', 4));
    pupil = await book.addPupil(klass, { firstName: 'Lina', lastName: 'Aloui' });
    parent = await book.addParentOf(pupil);
    await book.grade(test, pupil, 15);
    card = await issuedCardOf(pupil);
    return () => book.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  afterAll(() => harness?.stop());

  const issuedCardOf = async ({ id: studentId }: Student): Promise<string> => {
    const direction = await book.as(book.director);
    const gradePeriodId = book.term1.id;
    await direction('post', 'bulletins/generate', { studentId, gradePeriodId }).expect(200);
    return `/api/bulletins/${studentId}/${gradePeriodId}/pdf`;
  };

  const ask = async (who: User, path: string): Promise<Response> =>
    (await book.as(who))('post', 'document-links', { path });

  const linkTo = async (who: User, path: string): Promise<string> => {
    const { status, body } = await ask(who, path);
    expect(status).toBe(201);
    return body.url;
  };

  /** As a browser does: with nothing but the address. */
  const open = (url: string, language = 'fr'): Promise<Response> =>
    harness.http.get(url).set('Accept-Language', language).then();

  const secretOf = (url: string): string => url.split('?link=')[1]!;

  it('show the document to a browser that is signed in nowhere', async () => {
    const url = await linkTo(parent, card);

    const shown = await open(url);

    expect(shown.status).toBe(200);
    expect(shown.headers['content-type']).toBe('application/pdf');
    expect(shown.body).toEqual(PDF);
    // The phone may be shared: nothing is kept but what somebody saves.
    expect(shown.headers['cache-control']).toBe('private, no-store');
  });

  it('are saved under a name that a family recognises, in any script', async () => {
    const sami = await book.addPupil(null, { firstName: 'سامي', lastName: 'Ben Salah' });
    const klass = await book.addClass('CP-B');
    await harness.prisma.student.update({ where: { id: sami.id }, data: { classId: klass.id } });
    await book.grade(await book.addTest(klass, await book.addSubject('Arabe', 5)), sami, 12);
    const nameOf = async (path: string): Promise<string> =>
      (await open(await linkTo(book.director, path))).headers['content-disposition']!;
    const { schoolYear } = book.term1;

    expect(await nameOf(card)).toContain(
      `inline; filename="bulletin_Lina_Aloui_Trimestre_1_${schoolYear}.pdf"`,
    );
    expect(decodeURIComponent(await nameOf(await issuedCardOf(sami)))).toContain(
      `filename*=UTF-8''bulletin_سامي_Ben_Salah_Trimestre_1_${schoolYear}.pdf`,
    );
  });

  it('show the report of an activity too', async () => {
    const activity = await harness.prisma.activity.create({
      data: {
        id: createId(),
        tenantId: book.tenantId,
        name: 'Sortie au musée',
        report: {
          create: {
            id: createId(),
            tenantId: book.tenantId,
            title: 'Musée',
            summary: 'Bravo.',
            generatedById: book.director.id,
          },
        },
      },
    });

    const report = `/api/activities/${activity.id}/report/pdf`;
    const shown = await open(await linkTo(book.director, report));

    expect(shown.status).toBe(200);
    expect(shown.body).toEqual(PDF);
    expect(shown.headers['content-disposition']).toContain(
      'filename="rapport_Sortie_au_musee.pdf"',
    );
  });

  it('open one document, and nothing else', async () => {
    const other = await book.addPupil(null, { firstName: 'Omar', lastName: 'Ayari' });
    const link = secretOf(await linkTo(parent, card));

    expect((await open(card.replace(pupil.id, other.id) + `?link=${link}`)).status).toBe(401);
    expect((await open(`/api/students?link=${link}`)).status).toBe(401);
    expect((await open(`/api/auth/me?link=${link}`)).status).toBe(401);
  });

  it('give no more than what their owner may read', async () => {
    const stranger = await harness.createAccount(book.tenantId, 'PARENT');

    const shown = await open(await linkTo(stranger, card));

    expect(shown.status).toBe(403);
    expect(shown.body).not.toEqual(PDF);
  });

  it('are worth nothing as a session, nor is a session worth a link', async () => {
    const link = secretOf(await linkTo(parent, card));
    const { accessToken } = await harness.login(parent);

    await harness.http.get('/api/auth/me').set('Authorization', `Bearer ${link}`).expect(401);
    // What the live messages and the count of requests check tokens with.
    await expect(harness.moduleRef.get(JwtService).verifyAsync(link)).rejects.toThrow();
    expect((await open(`${card}?link=${accessToken}`)).status).toBe(401);
  });

  it('stop working after a few minutes, and say what to do', async () => {
    const url = await linkTo(parent, card);
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 3 * MINUTE_MS });

    const late = await open(url);
    const inArabic = await open(url, 'ar-TN,ar;q=0.9,fr;q=0.5');

    expect(late.status).toBe(401);
    expect(late.headers['content-type']).toContain('text/html');
    expect(late.text).toContain('<html lang="fr" dir="ltr">');
    expect(late.text).toContain('Retournez dans Klasso');
    expect(inArabic.text).toContain('<html lang="ar" dir="rtl">');
    expect(inArabic.text).toContain('كلاسو');
  });

  it('stop working with the account of their owner', async () => {
    const url = await linkTo(parent, card);
    const direction = await book.as(book.director);
    await direction('delete', `users/parents/${parent.id}`).expect(204);

    expect((await open(url)).status).toBe(401);
  });

  it.each(['', 'wrong', 'a.b.c', '&link=twice'])('refuse the damaged link « %s »', async (link) => {
    const refused = await open(`${card}?link=${link}`);

    expect(refused.status).toBe(401);
    expect(refused.headers['content-type']).toContain('text/html');
  });

  it.each([
    '/api/students',
    '/api/auth/me',
    'https://elsewhere.test/api/bulletins/a/b/pdf',
    '//elsewhere.test/api/bulletins/a/b/pdf',
    '/api/bulletins/../users/me/pdf',
    '/api/bulletins/a/b/pdf?download=1',
    '/api/pdf',
  ])('are not given for %s', async (path) => {
    expect((await ask(parent, path)).status).toBe(400);
  });

  it('are only given to somebody signed in', async () => {
    await harness.http.post('/api/document-links').send({ path: card }).expect(401);
  });
});
