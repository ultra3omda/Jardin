import { SUPPORTED_LOCALES, type Locale } from '@ecole-saas/shared';
import { describe, expect, it } from 'vitest';

import type { Notice } from './notice';
import { noticeText } from './notice-text';
import { MAIL_WORDS } from './texts/mail';

const AT = new Date('2026-12-02T09:30:00Z');
const DAY = new Date('2026-12-02T00:00:00Z');
const TUNIS = 'Africa/Tunis';

const GRADE = {
  subject: 'grade',
  student: 'Lina Ayari',
  course: 'Calcul',
  period: 'Trimestre 1',
} as const;
const LEAVE = {
  subject: 'leave',
  firstDay: DAY,
  lastDay: new Date('2026-12-04T00:00:00Z'),
  leaveId: 'l1',
} as const;
const REFUSED_LEAVE = { ...LEAVE, event: 'refused', reason: 'Semaine des examens' } as const;

/** One notice of each kind, with facts that are easy to find again in a text. */
const NOTICES: Notice[] = [
  ...(['issued', 'cancelled'] as const).map(
    (event): Notice => ({ subject: 'payslip', payslipId: 'p1', month: '2026-11', event }),
  ),
  ...[true, false].map(
    (hasRunningContract): Notice => ({
      subject: 'staff-account-closed',
      employee: 'Rym Jaziri',
      employeeId: 'e1',
      hasRunningContract,
    }),
  ),
  { subject: 'message', sender: 'Sonia Trabelsi', conversationId: 'c1' },
  { subject: 'announcement', title: 'Sortie au zoo', announcementId: 'n1' },
  { ...GRADE, isCorrection: false },
  { ...GRADE, isCorrection: true },
  { subject: 'absence', student: 'Lina Ayari', day: DAY, isExcused: false },
  { subject: 'late-arrival', student: 'Lina Ayari', day: DAY },
  { subject: 'attendance-correction', student: 'Lina Ayari', day: DAY, was: 'away', is: 'present' },
  { subject: 'attendance-correction', student: 'Lina Ayari', day: DAY, was: 'away', is: 'late' },
  { subject: 'attendance-correction', student: 'Lina Ayari', day: DAY, was: 'late', is: 'present' },
  { subject: 'invoice', student: 'Lina Ayari', amount: 125.755, currency: 'TND', invoiceId: 'f1' },
  {
    subject: 'invoices',
    student: 'Lina Ayari',
    count: 3,
    total: 1250.5,
    currency: 'TND',
    firstDay: DAY,
    lastDay: new Date('2027-02-05T00:00:00Z'),
  },
  {
    subject: 'payment-reminder',
    student: 'Lina Ayari',
    studentId: 's1',
    total: 420.5,
    currency: 'TND',
    dues: [
      { fee: 'Scolarité', instalment: 'Tranche 2', amount: 300, dueDay: DAY },
      { fee: 'Cantine', instalment: 'Tranche 3', amount: 120.5, dueDay: DAY },
    ],
  },
  { subject: 'observation', title: 'Difficultés de langage', studentId: 's1' },
  { subject: 'activity-report', activity: 'Potager', title: 'Première récolte', activityId: 'a1' },
  ...(['requested', 'confirmed', 'cancelled'] as const).map(
    (event): Notice => ({
      subject: 'appointment',
      event,
      other: 'Mourad Ben Ali',
      student: 'Lina Ayari',
      reason: 'Inscription',
      at: AT,
      appointmentId: 'r1',
    }),
  ),
  ...(['MINOR', 'MAJOR', 'SUSPENSION'] as const).map(
    (severity): Notice => ({ subject: 'discipline', student: 'Lina Ayari', severity }),
  ),
  ...(['SENT_HOME', 'EMERGENCY'] as const).map(
    (outcome): Notice => ({ subject: 'infirmary', student: 'Lina Ayari', outcome }),
  ),
  { subject: 'journal', student: 'Lina Ayari', day: DAY, studentId: 's1' },
  { ...LEAVE, event: 'requested', employee: 'Rym Jaziri' },
  REFUSED_LEAVE,
  ...(['approved', 'request-cancelled', 'cancelled'] as const).map(
    (event): Notice => ({ ...LEAVE, event }),
  ),
];

const read = (notice: Notice, locale: Locale = 'fr') => {
  const text = noticeText(notice, { locale, timeZone: TUNIS });
  // Numbers and hours come with spaces that do not break: a reader sees plain ones.
  const plain = (value: string): string => value.replace(/[\u00a0\u202f]/g, ' ');
  return {
    title: plain(text.title),
    body: plain(text.body),
    action: text.action,
    subjectLine: plain(text.discreet.title),
    push: `${plain(text.discreet.title)} ${plain(text.discreet.body)}`,
  };
};

const noticeOf = <S extends Notice['subject']>(subject: S): Extract<Notice, { subject: S }> =>
  NOTICES.find((notice) => notice.subject === subject) as Extract<Notice, { subject: S }>;

describe('the text of a notice', () => {
  it.each(SUPPORTED_LOCALES)('is whole in %s, whatever happened', (locale) => {
    for (const notice of NOTICES) {
      const { title, body, action, push } = read(notice, locale);

      for (const text of [title, body, action, push]) {
        expect(text.trim(), JSON.stringify(notice)).not.toBe('');
        expect(text).not.toMatch(/undefined|null|NaN|\[object|\(\)/);
      }
    }
  });

  it('is in the language of whoever reads it', () => {
    const absence = noticeOf('absence');

    expect(read(absence, 'fr').title).toBe('Absence signalée pour Lina Ayari');
    expect(read(absence, 'en').title).toBe('Lina Ayari was marked absent');
    expect(read(absence, 'es').title).toBe('Ausencia de Lina Ayari');
    expect(read(absence, 'ar').title).toMatch(/غياب.*Lina Ayari/);
  });

  it("says « d'Amine » in French, whatever happened", () => {
    const about = NOTICES.filter((notice) => 'student' in notice);

    for (const notice of about) {
      const { title, body, push } = read({ ...notice, student: 'Amine Ayari' } as Notice);
      expect(`${title} ${body} ${push}`).not.toMatch(/de Amine/);
    }
  });

  it.each([
    ['grade', 'en', /\bmark\b/],
    ['announcement', 'es', /\baviso\b/],
    ['discipline', 'ar', /حادثة/],
    ['infirmary', 'ar', /غرفة التمريض/],
  ] as const)('names things as the site and the app do (%s, %s)', (subject, locale, word) => {
    expect(read(noticeOf(subject), locale).body).toMatch(word);
  });

  it('speaks Arabic to one person', () => {
    const texts = NOTICES.map((notice) => Object.values(read(notice, 'ar')).join(' '));
    const { copyLink, footer } = MAIL_WORDS.ar;

    for (const text of [...texts, copyLink, footer('')]) {
      // The endings of "you" and of an order when several people are spoken to.
      expect(text).not.toMatch(/(?:كم|وا)(?!\p{L})/u);
    }
  });

  it('gives the hour of an appointment by the clock of the school', () => {
    const confirmed = NOTICES.find(
      (notice) => notice.subject === 'appointment' && notice.event === 'confirmed',
    )!;

    expect(read(confirmed).body).toBe(
      'Votre rendez-vous avec Mourad Ben Ali est confirmé : mercredi 2 décembre à 10:30.',
    );
  });

  it('says whom and what a request for an appointment is about', () => {
    const { body } = read({
      subject: 'appointment',
      event: 'requested',
      other: 'Mourad Ben Ali',
      student: 'Lina Ayari',
      reason: 'Point sur la scolarité',
      at: AT,
      appointmentId: 'r1',
    });

    expect(body).toContain('Mourad Ben Ali');
    expect(body).toContain('Lina Ayari');
    expect(body).toContain('Point sur la scolarité');
    expect(body).toContain('mercredi 2 décembre à 10:30');
  });

  it('gives an amount to the millime, with its currency', () => {
    expect(read(noticeOf('invoice')).body).toContain('125,755 TND');
    expect(read({ ...noticeOf('invoice'), amount: 1250.5 }).body).toContain('1 250,500 TND');
    expect(read({ ...noticeOf('invoice'), currency: 'EUR' }).body).toContain('125,76 €');
  });

  it('still gives an amount whose currency was typed by hand', () => {
    expect(read({ ...noticeOf('invoice'), currency: 'DT' }).body).toContain('125,755 DT');
    expect(read({ ...noticeOf('invoice'), amount: 1250.5, currency: 'DT' }).body).toContain(
      '1 250,500 DT',
    );
  });

  it('tells of several invoices at once: how many, their total, and when they are due', () => {
    expect(read(noticeOf('invoices'))).toMatchObject({
      title: 'Nouvelles factures',
      body:
        '3 factures ont été émises pour Lina Ayari, pour un total de 1 250,500 TND. ' +
        'Échéances du 2 décembre 2026 au 5 février 2027.',
      action: 'Voir mes factures',
    });
  });

  describe('about what is past due', () => {
    const reminder = noticeOf('payment-reminder');

    it('gives the total, then what it is made of', () => {
      expect(read(reminder).body).toBe(
        'Il reste 420,500 TND à régler pour Lina Ayari. ' +
          'Scolarité (Tranche 2) : 300,000 TND, échéance du 2 décembre 2026. ' +
          'Cantine (Tranche 3) : 120,500 TND, échéance du 2 décembre 2026.',
      );
    });

    it('does not repeat the amount when there is only one', () => {
      expect(read({ ...reminder, total: 300, dues: reminder.dues.slice(0, 1) }).body).toBe(
        'Il reste 300,000 TND à régler pour Lina Ayari. ' +
          'Scolarité (Tranche 2), échéance du 2 décembre 2026.',
      );
    });

    it('shows the total alone on a locked phone, however long the list', () => {
      expect(read(reminder).push).toContain('Il reste 420,500 TND à régler pour Lina Ayari.');
      expect(read(reminder).push).not.toContain('Tranche');
    });
  });

  it('keeps the day of an absence, whatever the time zone', () => {
    const text = noticeText(noticeOf('absence'), { locale: 'fr', timeZone: 'America/Montreal' });

    expect(text.body).toContain('2 décembre 2026');
  });

  it.each([
    [
      'away',
      'present',
      'Absence annulée pour Lina Ayari',
      "L'absence signalée pour le 2 décembre 2026 est annulée : Lina Ayari était bien là.",
    ],
    [
      'away',
      'late',
      'Absence annulée pour Lina Ayari',
      "L'absence signalée pour le 2 décembre 2026 est annulée : Lina Ayari avait seulement du retard.",
    ],
    [
      'late',
      'present',
      'Retard annulé pour Lina Ayari',
      "Le retard signalé pour le 2 décembre 2026 est annulé : Lina Ayari était à l'heure.",
    ],
  ] as const)('says what a correction changes: %s, then %s', (was, is, title, body) => {
    const correction = {
      subject: 'attendance-correction',
      student: 'Lina Ayari',
      day: DAY,
    } as const;

    expect(read({ ...correction, was, is })).toMatchObject({ title, body });
  });

  describe('with the names and the words people typed', () => {
    const TYPED =
      /^(sender|other|student|title|activity|course|period|fee|instalment|employee|reason)$/;
    const LATIN = /\p{Script=Latin}/u;
    const ARABIC = /\p{Script=Arabic}/u;

    const isTyped = (name: string): boolean => TYPED.test(name);
    /** Every notice that has some, with these words wherever people type theirs. */
    const typedAs = (words: string): Notice[] => {
      const retyped = (facts: object): object =>
        Object.fromEntries(
          Object.entries(facts).map(([name, fact]: [string, unknown]) => {
            if (Array.isArray(fact)) return [name, fact.map(retyped)];
            return [name, isTyped(name) ? words : fact];
          }),
        );
      return NOTICES.filter((notice) => Object.keys(notice).some(isTyped)).map(
        (notice) => retyped(notice) as Notice,
      );
    };
    const allOf = (notice: Notice, locale: Locale): string => {
      const { title, body, push } = read(notice, locale);
      return [title, body, push].join(' ');
    };

    it.each([
      ['fr', 'أحمد (القسم CE1)، يوم 5 جانفي.', ARABIC],
      ['en', 'أحمد (القسم CE1)، يوم 5 جانفي.', ARABIC],
      ['es', 'أحمد (القسم CE1)، يوم 5 جانفي.', ARABIC],
      ['ar', 'Ahmed (classe CE1), le 5 !', LATIN],
    ] as const)('keeps both in order, in %s, in two scripts', (locale, words, otherScript) => {
      for (const notice of typedAs(words)) {
        const text = allOf(notice, locale);
        // The marks that isolate those words. Without them they change places on screen, and
        // a sentence that begins with a name runs the way of the name.
        const isolated = `\u2068${words}\u2069`;
        expect(text, notice.subject).toContain(isolated);
        expect(text.replaceAll(isolated, ''), notice.subject).not.toMatch(otherScript);
      }
    });

    it.each([
      ['fr', 'Réunion de la classe CE1 !'],
      ['ar', 'اجتماع الأولياء يوم 5 جانفي.'],
    ] as const)('adds nothing, in %s, to words that run the same way', (locale, words) => {
      for (const notice of typedAs(words)) {
        expect(allOf(notice, locale), notice.subject).toContain(words);
        expect(allOf(notice, locale), notice.subject).not.toMatch(/[\u2068\u2069]/);
      }
    });
  });

  describe('about a leave', () => {
    it('tells the direction whose it is, and when', () => {
      expect(read({ ...LEAVE, event: 'requested', employee: 'Rym Jaziri' })).toMatchObject({
        title: 'Demande de congé',
        body: 'Rym Jaziri, du 2 décembre 2026 au 4 décembre 2026.',
      });
    });

    it('gives the reason of a refusal', () => {
      expect(read(REFUSED_LEAVE)).toMatchObject({
        title: 'Congé refusé',
        body: 'Votre congé du 2 décembre 2026 au 4 décembre 2026 est refusé. Motif : Semaine des examens',
      });
    });

    it.each([
      [
        'approved',
        'Congé approuvé',
        'Votre congé du 2 décembre 2026 au 4 décembre 2026 est approuvé.',
      ],
      [
        'request-cancelled',
        'Demande de congé annulée',
        'La direction a annulé votre demande de congé du 2 décembre 2026 au 4 décembre 2026.',
      ],
      [
        'cancelled',
        'Congé annulé',
        'La direction a annulé votre congé du 2 décembre 2026 au 4 décembre 2026.',
      ],
    ] as const)('says what becomes of it: %s', (event, title, body) => {
      expect(read({ ...LEAVE, event })).toMatchObject({ title, body });
    });

    it('names a single day once', () => {
      const { body } = read({ ...LEAVE, event: 'approved', lastDay: DAY });

      expect(body).toBe('Votre congé du 2 décembre 2026 est approuvé.');
    });
  });

  it.each([
    [
      'fr',
      'Note modifiée : Calcul',
      "La note d'Amine Ayari en Calcul a été modifiée (Trimestre 1).",
    ],
    ['en', 'Mark changed: Calcul', "Amine Ayari's mark in Calcul has been changed (Trimestre 1)."],
    [
      'es',
      'Nota modificada: Calcul',
      'La nota de Amine Ayari en Calcul se ha modificado (Trimestre 1).',
    ],
    [
      'ar',
      'تعديل عدد: \u2068Calcul\u2069',
      'عُدّل عدد \u2068Amine Ayari\u2069 في \u2068Calcul\u2069 (\u2068Trimestre 1\u2069).',
    ],
  ] as const)('does not announce a corrected grade as a second one (%s)', (locale, title, body) => {
    const { action } = read({ ...GRADE, isCorrection: false }, locale);

    expect(read({ ...GRADE, student: 'Amine Ayari', isCorrection: true }, locale)).toMatchObject({
      title,
      body,
      action,
    });
  });

  it.each([
    [false, 'Une nouvelle note en Calcul a été publiée pour Lina Ayari.'],
    [true, 'La note de Lina Ayari en Calcul a été modifiée.'],
  ])('leaves out the period of a grade that has none (corrected: %s)', (isCorrection, body) => {
    expect(read({ ...GRADE, isCorrection, period: undefined }).body).toBe(body);
  });
});

describe('what shows on a locked phone or in a list of mails', () => {
  it.each([
    ['fr', /disciplin|incident|suspension|infirmerie|urgence infirmerie|langage/i],
    ['en', /disciplin|behaviour|incident|suspen|infirmary|nurse|langage/i],
    ['es', /disciplin|incidente|expuls|enfermer|langage/i],
    ['ar', /انضباط|سلوك|حادث|رفت|تمريض|عيادة|langage/],
  ] as const)('never tells a matter of health or discipline (%s)', (locale, detail) => {
    const sensitive = NOTICES.filter(({ subject }) =>
      ['discipline', 'infirmary', 'observation'].includes(subject),
    );

    for (const notice of sensitive) {
      const { title, body, push } = read(notice, locale);
      expect(`${title} ${body}`, 'the detail is inside').toMatch(detail);
      expect(push).not.toMatch(detail);
    }
  });

  it.each(SUPPORTED_LOCALES)('keeps the reason of a refused leave for the app (%s)', (locale) => {
    const { body, push } = read(REFUSED_LEAVE, locale);

    expect(body).toContain('Semaine des examens');
    expect(push).not.toContain('Semaine des examens');
  });

  it('still says that an emergency cannot wait', () => {
    const emergency = read({ subject: 'infirmary', student: 'Lina Ayari', outcome: 'EMERGENCY' });

    expect(emergency.subjectLine).toBe("Urgent : contactez l'école au sujet de Lina Ayari");
  });

  it('is the text itself when it holds nothing private', () => {
    const { title, subjectLine } = read(noticeOf('grade'));

    expect(subjectLine).toBe(title);
  });
});
