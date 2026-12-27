import { renderHook } from '@testing-library/react';
import { createElement, Fragment } from 'react';
import { afterEach, describe, expect, it } from 'vitest';

import type { Locale } from '@/i18n';
import { closeSchool } from '@/lib/api/__tests__/fake-school-api';
import { inSchoolOf } from '@/lib/api/__tests__/fake-school-routes';
import { inLocale } from '@/lib/test-utils/in-locale';

import { describeTrace, type Trace, type Words } from '../describe-trace';
import { subjectOf } from '../trace-subject';
import { useWords } from '../use-words';

const PUPIL = 'a'.repeat(24);
const CLASS_A = 'b'.repeat(24);
const CLASS_B = 'c'.repeat(24);
const SUPPLIER = 'd'.repeat(24);
const UNKNOWN = 'z'.repeat(24);

const NAMES = {
  [PUPIL]: 'Lina Haddad',
  [CLASS_A]: 'CP A',
  [CLASS_B]: 'CE1 B',
  [SUPPLIER]: 'Papeterie Centrale',
};

/** The words of a reader of this language. */
const inWords = (locale: Locale): Words =>
  renderHook(() => useWords(), {
    wrapper: ({ children }) => inLocale(createElement(Fragment, null, children), locale),
  }).result.current;
const forDirector = (locale: Locale = 'fr'): Words => ({ ...inWords(locale), names: NAMES });
const forPlatform = (): Words => ({ ...inWords('fr'), isTechnical: true });

const trace = (details: Trace['details'], listLengths: Trace['listLengths'] = {}): Trace => ({
  details,
  listLengths,
});
const lines = (details: Trace['details'], words = forDirector(), lengths = {}) =>
  describeTrace(trace(details, lengths), words).lines.map(({ label, texts }) => [label, ...texts]);

afterEach(closeSchool);

describe('The details of a trace', () => {
  it('are read in the same order whatever the one of the database', () => {
    expect(lines({ maxScore: 20, title: 'Dictée', classId: CLASS_A })).toEqual([
      ['Classe', 'CP A'],
      ['Titre', 'Dictée'],
      ['Barème', '20'],
    ]);
  });

  it('are said in words: days, instants, codes, decimals', () => {
    expect(
      lines({
        date: '2026-10-05T00:00:00.000Z',
        linkedAt: '2026-10-05T07:30:00.000Z',
        relationType: 'MOTHER',
        isPrimaryContact: true,
        overallAverage: 12.5,
        origin: 'student_imported',
      }),
    ).toEqual([
      ["Lien avec l'enfant", 'Mère'],
      ['Contact principal', 'Oui'],
      ['Origine', 'Import'],
      ['Rattaché le', expect.stringMatching(/5 oct\. 2026.*08:30/)],
      ['Date', '05/10/2026'],
      ['Moyenne générale', '12,5'],
    ]);
  });

  it('name the languages, the countries and what was chosen in a list', () => {
    expect(
      lines({
        sex: 'F',
        nationality: 'TN',
        motherTongue: 'ar',
        category: 'MOTRICITE',
        audience: 'TEACHERS',
        visibleToParent: true,
      }),
    ).toEqual([
      ['Sexe', 'Féminin'],
      ['Nationalité', 'Tunisie'],
      ['Langue maternelle', 'arabe'],
      ['Destinataires', 'Enseignants'],
      ['Catégorie', 'Motricité'],
      ['Montré aux parents', 'Oui'],
    ]);
  });

  it('name the days of the week, and read the lists that the changes keep as text', () => {
    const { changes } = describeTrace(
      trace({
        dayOfWeek: 1,
        fields: ['dayOfWeek', 'allergens', 'levels'],
        values: {
          dayOfWeek: { from: 1, to: 2 },
          allergens: { from: '["gluten","arachides"]', to: '["gluten"]' },
          levels: { from: '[]', to: '["CP"]' },
        },
      }),
      forDirector(),
    );

    expect(lines({ dayOfWeek: 1 })).toEqual([['Jour', 'Lundi']]);
    expect(changes.map(({ label, before, after }) => [label, before, after])).toEqual([
      ['Jour', 'Lundi', 'Mardi'],
      ['Allergènes', 'gluten, arachides', 'gluten'],
      ['Niveaux', 'vide', 'CP'],
    ]);
  });

  it('are given as they were typed when they only look like a code', () => {
    expect(lines({ title: 'constructor', location: '[Gymnase]', note: 'LATE.' })).toEqual([
      ['Titre', 'constructor'],
      ['Lieu', '[Gymnase]'],
      ['Note interne', 'LATE.'],
    ]);
  });

  it('are said with the words of a kindergarten in a kindergarten', () => {
    inSchoolOf('KINDERGARTEN');

    expect(lines({ studentId: PUPIL, classId: CLASS_A, role: 'TEACHER' })).toEqual([
      ['Enfant', 'Lina Haddad'],
      ['Groupe', 'CP A'],
      ['Rôle', 'Animateur'],
    ]);
  });

  it('are said in the language of the reader', () => {
    const changes = [
      { studentId: PUPIL, fields: ['status'], values: { status: { from: 'ABSENT', to: 'LATE' } } },
    ];

    expect(lines({ overallAverage: 12.5, changes }, forDirector('en'))).toEqual([
      ['Corrections', 'Student: Lina Haddad; Status: Absent → Late'],
      ['Overall average', '12.5'],
    ]);
    expect(lines({ studentIds: [PUPIL], changes }, forDirector('ar'), { studentIds: 4 })).toEqual([
      ['التلاميذ', '\u2068Lina Haddad\u2069 و3 آخرون'],
      [
        'التصحيحات',
        '\u2068التلميذ: \u2068Lina Haddad\u2069؛ الحالة: من \u2068غائب\u2069 إلى \u2068متأخر\u2069\u2069',
      ],
    ]);
  });

  it('give one line for each thing of a list, and how many are left out', () => {
    const moves = [
      { fromClassId: CLASS_A, to: CLASS_B, studentIds: [PUPIL] },
      { fromClassId: CLASS_B, to: 'GRADUATED', studentIds: [PUPIL] },
    ];

    expect(lines({ moves }, forDirector(), { 'moves.0.studentIds': 12, moves: 3 })).toEqual([
      [
        'Passages',
        'Élèves : Lina Haddad et 11 autres ; De : CP A ; Vers : CE1 B',
        'Élèves : Lina Haddad ; De : CE1 B ; Vers : Fin de scolarité',
        'et 1 autre',
      ],
    ]);
  });

  it('say what changed inside a list', () => {
    const changes = [
      { studentId: PUPIL, fields: ['status'], values: { status: { from: 'ABSENT', to: 'LATE' } } },
    ];

    expect(lines({ changes })).toEqual([
      ['Corrections', 'Élève : Lina Haddad ; Statut : Absent → Retard'],
    ]);
  });

  it('name the fields whose content is not kept, once each', () => {
    const { changes } = describeTrace(
      trace({ fields: ['notes', 'type'], values: { type: { from: 'FIRE', to: 'OTHER' } } }),
      forDirector(),
    );

    expect(changes).toEqual([
      expect.objectContaining({ label: 'Notes libres', isKept: false }),
      expect.objectContaining({ label: 'Type', before: 'Incendie', after: 'Autre', isKept: true }),
    ]);
  });

  it('say what was received, spent and counted', () => {
    const payment = {
      invoiceId: UNKNOWN,
      invoiceNumber: '2026-000123',
      studentId: PUPIL,
      amount: 75.125,
      method: 'cheque',
      reference: '0012345',
      paidOn: '2026-10-05',
      cashSessionId: null,
      reason: 'Saisi deux fois',
    };
    expect(lines(payment)).toEqual([
      ['Élève', 'Lina Haddad'],
      ['Motif', 'Saisi deux fois'],
      ['Numéro de facture', '2026-000123'],
      ['Montant', '75,125'],
      ['Moyen de paiement', 'Chèque'],
      ['Référence', '0012345'],
      ['Payé le', '05/10/2026'],
    ]);

    const expense = {
      category: 'Fournitures',
      supplierId: SUPPLIER,
      amount: 20.5,
      method: 'cash',
      paidAt: '2026-10-05',
      cashMovement: { id: UNKNOWN, cashSessionId: UNKNOWN, amount: 20.5 },
    };
    expect(lines(expense)).toEqual([
      ['Fournisseur', 'Papeterie Centrale'],
      ['Montant', '20,500'],
      ['Moyen de paiement', 'Espèces'],
      ['Payé le', '05/10/2026'],
      ['Mouvement de caisse retiré', 'Montant : 20,500'],
      ['Catégorie', 'Fournitures'],
    ]);

    expect(lines({ variance: -0.5, countedAmount: 599.5, expectedAmount: 600 })).toEqual([
      ['Solde attendu', '600,000'],
      ['Montant compté', '599,500'],
      ['Écart', '-0,500'],
    ]);
  });

  it('keep the order of a typed number on an Arabic page', () => {
    const values = { phone: { from: null, to: '+216 74 000 000' } };
    const { changes } = describeTrace(trace({ values }), forDirector('ar'));

    expect(changes).toEqual([
      expect.objectContaining({ before: 'فارغ', after: '\u2068+216 74 000 000\u2069' }),
    ]);
    expect(lines({ invoiceNumber: '2026-000123' }, forDirector('ar'))).toEqual([
      ['رقم الفاتورة', '\u20682026-000123\u2069'],
    ]);
  });

  it('leave out what means nothing to a school, and show it to the platform', () => {
    const details = { objectKey: 'exports/1.zip', sessionId: UNKNOWN, warpFactor: 9 };

    expect(lines(details)).toEqual([['warpFactor', '9']]);
    expect(lines({ delivered: true, providerId: 're_1', error: 'smtp' })).toEqual([]);
    expect(lines(details, forPlatform())).toEqual([
      ['objectKey', 'exports/1.zip'],
      ['sessionId', UNKNOWN],
      ['warpFactor', '9'],
    ]);
  });
});

describe('What an action was about', () => {
  it.each([
    [
      { studentId: PUPIL, classId: CLASS_A },
      { text: 'Lina Haddad', href: `/students/${PUPIL}` },
    ],
    [{ studentId: UNKNOWN, classId: CLASS_A }, { text: 'CP A' }],
    [{ subjectId: UNKNOWN, name: 'Musique' }, { text: 'Musique' }],
    [{ email: 'rim@ecole.test', reason: 'not-found' }, { text: 'rim@ecole.test' }],
    [{ category: 'Fournitures', supplierId: SUPPLIER }, { text: 'Papeterie Centrale' }],
    [{ category: 'Fournitures', supplierId: null }, { text: 'Fournitures' }],
    [{ studentId: null, invoiceNumber: '2026-000123' }, { text: '2026-000123' }],
    [{ rowCount: 32, studentIds: [PUPIL] }, { text: '32 élèves' }],
    [{ classId: CLASS_A, studentIds: [PUPIL, UNKNOWN] }, { text: '2 élèves' }],
    [{ level: 'CP', name: 'Cantine', studentIds: [PUPIL, UNKNOWN] }, { text: '2 élèves' }],
    [
      { classId: CLASS_A, studentIds: [PUPIL] },
      { text: 'Lina Haddad', href: `/students/${PUPIL}` },
    ],
    [{ classId: CLASS_A, studentIds: [UNKNOWN] }, { text: 'CP A' }],
    [{ name: 'Cantine', studentIds: [PUPIL, UNKNOWN] }, { text: 'Cantine' }],
    [{ entity: 'bus-routes', imported: 4 }, { text: 'Lignes de bus' }],
    [{ menuId: UNKNOWN, date: '2027-03-01' }, { text: 'lundi 1 mars 2027' }],
    [{ sessionId: UNKNOWN }, null],
  ])('%j', (details, expected) => {
    expect(subjectOf(trace(details), forDirector())).toEqual(expected);
  });

  it('counts all the pupils who were chosen, not only those the API names', () => {
    const chosen = trace({ classId: CLASS_A, studentIds: [PUPIL, UNKNOWN] }, { studentIds: 34 });

    expect(subjectOf(chosen, forDirector())).toEqual({ text: '34 élèves' });
  });
});
