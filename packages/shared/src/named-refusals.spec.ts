import { describe, expect, it } from 'vitest';

import { SUPPORTED_LOCALES, type Locale } from './index';
import { NAMED_REFUSALS, namedRefusal } from './named-refusals';

/** The other lesson, as the API describes it. */
const conflict = {
  className: 'CP-A',
  subject: 'Maths',
  dayOfWeek: 1,
  periodStart: '08:00',
  periodEnd: '09:00',
  teacherName: 'Rim Gharbi',
  room: 'Salle 3',
};
const BODIES: Record<(typeof NAMED_REFUSALS)[number], object> = {
  CLASS_ALREADY_HAS_LESSON: { conflict },
  TEACHER_ALREADY_TEACHING: { conflict },
  ROOM_ALREADY_USED: { conflict },
  CLASS_NOT_EMPTY: { studentCount: 24 },
  ROLL_CALL_NOT_TAKEN: { date: '2027-03-01' },
  EMAIL_ALREADY_USED: { role: 'TEACHER' },
  ACCOUNT_DEACTIVATED: { role: 'PARENT' },
  INVOICE_HAS_PAYMENTS: { invoiceNumber: '2026-000121' },
  PLAN_STUDENT_LIMIT_EXCEEDED: { studentCount: 250, maxStudents: 200 },
  UPLOAD_TOO_LARGE: { megabytes: 20 },
};

/** All of it at once. */
const BODY = {
  conflict,
  studentCount: 24,
  maxStudents: 20,
  date: '2027-03-01',
  role: 'TEACHER',
  megabytes: 20,
  invoiceNumber: '2026-000121',
};

describe('namedRefusal', () => {
  it('names the other lesson in the words of the reader', () => {
    const say = (language: Locale) =>
      namedRefusal(language, 'TEACHER_ALREADY_TEACHING', { conflict });

    expect(say('fr')).toBe('Rim Gharbi enseigne déjà « Maths » à CP-A le lundi de 08:00 à 09:00.');
    expect(say('en')).toBe(
      'Rim Gharbi already teaches “Maths” to CP-A on Monday from 08:00 to 09:00.',
    );
    expect(say('es')).toBe('Rim Gharbi ya da «Maths» a CP-A el lunes de 08:00 a 09:00.');
    expect(say('ar')).toBe('لدى Rim Gharbi حصة «Maths» مع CP-A يوم الاثنين من 08:00 إلى 09:00.');
  });

  it('says how many pupils a class has, and which roll call is missing', () => {
    expect(namedRefusal('fr', 'CLASS_NOT_EMPTY', { studentCount: 24 })).toBe(
      'Élèves encore dans cette classe : 24. Changez-les de classe avant de la supprimer.',
    );
    expect(namedRefusal('en', 'ROLL_CALL_NOT_TAKEN', { date: '2027-03-01' })).toBe(
      'The roll was not called on 1 March 2027 for this class. Call it, or choose another day.',
    );
  });

  it('says how many pupils a plan is for, and how many the school has', () => {
    const body = { studentCount: 250, maxStudents: 200 };

    expect(namedRefusal('fr', 'PLAN_STUDENT_LIMIT_EXCEEDED', body)).toBe(
      "Cette formule s'arrête à 200 élèves et l'établissement en a 250. Choisissez une formule plus large.",
    );
    expect(namedRefusal('es', 'PLAN_STUDENT_LIMIT_EXCEEDED', body, true)).toBe(
      'Este plan llega hasta 200 niños y el centro tiene 250. Elige un plan más amplio.',
    );
  });

  it('says how much a file may weigh', () => {
    const say = (language: Locale) =>
      namedRefusal(language, 'UPLOAD_TOO_LARGE', { code: 'UPLOAD_TOO_LARGE', megabytes: 20 });

    expect(say('fr')).toBe('Ce fichier dépasse 20 Mo. Choisissez-en un plus léger.');
    expect(say('en')).toBe('This file is over 20 MB. Choose a lighter one.');
    expect(say('es')).toBe('Este archivo supera los 20 MB. Elige uno más ligero.');
    expect(say('ar')).toBe('يتجاوز هذا الملف 20 ميغابايت. اختر ملفًا أخفّ.');
  });

  it('says whose address it is, and who can open a closed account again', () => {
    expect(namedRefusal('fr', 'EMAIL_ALREADY_USED', { role: 'PARENT' })).toBe(
      'Cette adresse e-mail est déjà utilisée par un compte parent de cet établissement.',
    );
    expect(namedRefusal('fr', 'ACCOUNT_DEACTIVATED', { role: 'TEACHER' })).toContain(
      'Réactivez-le',
    );
    expect(namedRefusal('fr', 'ACCOUNT_DEACTIVATED', { role: 'SCHOOL_ADMIN' })).toContain(
      'Contactez le support',
    );
  });

  it('says on which invoice something was received, its number in its order in Arabic too', () => {
    const say = (language: Locale) =>
      namedRefusal(language, 'INVOICE_HAS_PAYMENTS', { invoiceNumber: '2026-000121' });

    expect(say('fr')).toBe(
      "Des paiements sont enregistrés sur la facture 2026-000121. Annulez-les d'abord.",
    );
    expect(say('ar')).toContain('\u20682026-000121\u2069');
  });

  it('speaks of children, groups and educators in a nursery', () => {
    const say = (language: Locale, code: string) => namedRefusal(language, code, BODY, true);

    expect(say('fr', 'CLASS_NOT_EMPTY')).toBe(
      'Enfants encore dans ce groupe : 24. Changez-les de groupe avant de le supprimer.',
    );
    expect(say('en', 'EMAIL_ALREADY_USED')).toContain('an educator account');
    expect(say('ar', 'TEACHER_ALREADY_TEACHING')).toContain('نشاط');
    expect(say('es', 'ROLL_CALL_NOT_TAKEN')).toContain('grupo');
    expect(
      NAMED_REFUSALS.filter((code) => /élève|classe|enseign/i.test(say('fr', code) ?? 'classe')),
    ).toEqual([]);
  });

  it.each(NAMED_REFUSALS)('says %s in each language, in its own words', (code) => {
    const said = SUPPORTED_LOCALES.map((language) => namedRefusal(language, code, BODIES[code]));

    expect(new Set(said).size).toBe(SUPPORTED_LOCALES.length);
    expect(said.filter((sentence) => !sentence || /[{}]|undefined|\s\s/.test(sentence))).toEqual(
      [],
    );
  });

  it('leaves the plain sentence when what it names was not sent', () => {
    expect(
      namedRefusal('fr', 'EMAIL_ALREADY_USED', { code: 'EMAIL_ALREADY_USED' }),
    ).toBeUndefined();
    expect(namedRefusal('fr', 'EMAIL_ALREADY_USED', { role: 'COMMERCIAL' })).toBeUndefined();
    expect(
      namedRefusal('fr', 'ROOM_ALREADY_USED', { conflict: { ...conflict, room: null } }),
    ).toBeUndefined();
    expect(namedRefusal('fr', 'CLASS_NOT_EMPTY', null)).toBeUndefined();
    expect(namedRefusal('fr', 'CLASS_NOT_FOUND', { studentCount: 24 })).toBeUndefined();
  });
});
