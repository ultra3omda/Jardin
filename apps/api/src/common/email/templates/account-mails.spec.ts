import type { Locale } from '@ecole-saas/shared';
import { render } from '@react-email/render';
import { createElement, type ReactElement } from 'react';
import { describe, expect, it } from 'vitest';

import { ExportReadyEmail, exportReadySubject } from './export-ready';
import { InviteEmail, inviteSubject } from './invite';
import { ResetPasswordEmail, resetPasswordSubject } from './reset-password';
import { VerifyEmail, verifyEmailSubject } from './verify-email';
import { WelcomeAccountEmail, welcomeAccountSubject } from './welcome-account';

const SCHOOL = 'Les Jasmins';
const LINK = 'https://klasso.test/lien?token=abc';
const LOGIN = 'https://klasso.test/t/jasmins/login';
const LOCALES: readonly Locale[] = ['fr', 'en', 'ar', 'es'];

interface Mail {
  subject: string;
  template: ReactElement;
}

/** Every mail about an account; without a language, as its senders wrote it so far. */
const MAILS: Record<string, (locale?: Locale) => Mail> = {
  'that confirms an address': (locale) => ({
    subject: verifyEmailSubject(locale, SCHOOL),
    template: createElement(VerifyEmail, {
      locale,
      firstName: 'Salma',
      verifyUrl: LINK,
      tenantName: SCHOOL,
    }),
  }),
  'that opens the way to a new password': (locale) => ({
    subject: resetPasswordSubject(locale, SCHOOL),
    template: createElement(ResetPasswordEmail, {
      locale,
      firstName: 'Salma',
      resetUrl: LINK,
      tenantName: SCHOOL,
    }),
  }),
  'that welcomes to an account': (locale) => ({
    subject: welcomeAccountSubject(locale, SCHOOL),
    template: createElement(WelcomeAccountEmail, {
      locale,
      firstName: 'Salma',
      schoolName: SCHOOL,
      passwordUrl: LINK,
      loginUrl: LOGIN,
      expiresInDays: 7,
    }),
  }),
  'that gives the exported data': (locale) => ({
    subject: exportReadySubject(locale, SCHOOL),
    template: createElement(ExportReadyEmail, {
      locale,
      firstName: 'Salma',
      downloadUrl: LINK,
      expiresAtIso: '2026-07-01T08:00:00.000Z',
      tenantName: SCHOOL,
    }),
  }),
  'that invites a director': (locale) => ({
    subject: inviteSubject(locale, SCHOOL),
    template: createElement(InviteEmail, {
      locale,
      inviterName: 'Amine',
      registerUrl: LINK,
      expiresInDays: 14,
      tenantName: SCHOOL,
    }),
  }),
};

const DIRECTION: Record<Locale, string> = { fr: 'ltr', en: 'ltr', ar: 'rtl', es: 'ltr' };
const FRENCH = /\b(vous|votre|bonjour|lien|cliquez|jours?|heures|école)\b/i;

/** What is read, without the names and the addresses that are the same in every language. */
async function wordsOf({ subject, template }: Mail): Promise<string> {
  const text = await render(template, { plainText: true });
  return [LINK, LOGIN, SCHOOL, 'Salma', 'Amine', 'Klasso', 'ZIP'].reduce(
    (words, name) => words.replaceAll(name, ''),
    `${subject}\n${text}`,
  );
}

const textOf = async (name: string, locale?: Locale): Promise<string> =>
  (await render(MAILS[name]!(locale).template, { plainText: true })).replace(/\s+/g, ' ');

describe.each(Object.entries(MAILS))('The mail %s', (_name, write) => {
  it.each(LOCALES)(
    'is laid out for its language, with its link and the school (%s)',
    async (locale) => {
      const { subject, template } = write(locale);
      const html = await render(template);

      expect(html).toMatch(new RegExp(`<html[^>]*dir="${DIRECTION[locale]}"[^>]*lang="${locale}"`));
      expect(html).toContain(`href="${LINK}"`);
      expect(html).toContain(SCHOOL);
      expect(subject).toContain(SCHOOL);
    },
  );

  it('is wholly in the language of its reader', async () => {
    expect(await wordsOf(write('ar'))).not.toMatch(/[a-z]{2,}/i);
    expect(await wordsOf(write('en'))).not.toMatch(FRENCH);
    expect(await wordsOf(write('es'))).not.toMatch(FRENCH);
  });

  it('speaks to one person, of their "centro" in Spanish', async () => {
    // The endings of "you" and of an order when several people are spoken to.
    expect(await wordsOf(write('ar'))).not.toMatch(/(?:كم|وا)(?!\p{L})/u);
    expect(await wordsOf(write('es'))).not.toMatch(/escuela/i);
  });

  it('is in French for whoever sends it without a language', async () => {
    expect(await wordsOf(write())).toBe(await wordsOf(write('fr')));
    expect(await wordsOf(write())).toMatch(FRENCH);
  });
});

describe('What the mails about an account say', () => {
  it('counts the days the way each language does', async () => {
    const welcome = 'that welcomes to an account';
    expect(await textOf(welcome, 'fr')).toContain('expire dans 7 jours');
    expect(await textOf(welcome, 'ar')).toContain('7 أيام');
    expect(await textOf('that invites a director', 'ar')).toContain('14 يومًا');
  });

  it('invites a director to take over a school that is ready for them', async () => {
    const text = await textOf('that invites a director');
    expect(text).toContain('Amine vous invite à diriger Les Jasmins sur Klasso.');
    expect(text).toContain('déjà créé');
    expect(text).toContain("ne fonctionne qu'une fois et expire dans 14 jours");
  });

  it('gives the end of a link in the time of the school', async () => {
    expect(await textOf('that gives the exported data', 'fr')).toContain(
      "valable jusqu'au 01 juillet 2026 à 09:00",
    );
  });

  it('promises nothing that the exported data does not hold', async () => {
    const text = await textOf('that gives the exported data');
    expect(text).not.toMatch(/messages|factures|classes/i);
  });
});
