import { describe, expect, it } from 'vitest';

import { schoolClock } from '@/lib/api/school-clock';
import { schoolTermsOf } from '@/lib/school/use-school-terms';

import { describeTrace, type Trace, type Words } from '../describe-trace';
import { subjectOf } from '../trace-subject';

const PUPIL = 'a'.repeat(24);
const CLASS_A = 'b'.repeat(24);
const CLASS_B = 'c'.repeat(24);
const UNKNOWN = 'z'.repeat(24);

const forDirector: Words = {
  names: { [PUPIL]: 'Lina Haddad', [CLASS_A]: 'CP A', [CLASS_B]: 'CE1 B' },
  terms: schoolTermsOf('PRIMARY_SCHOOL'),
  clock: schoolClock('Africa/Tunis'),
};
const forPlatform: Words = { ...forDirector, names: {}, isTechnical: true };

const trace = (details: Trace['details'], listLengths: Trace['listLengths'] = {}): Trace => ({
  details,
  listLengths,
});
const lines = (details: Trace['details'], words = forDirector, lengths = {}) =>
  describeTrace(trace(details, lengths), words).lines.map(({ label, texts }) => [label, ...texts]);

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

  it('give one line for each thing of a list, and how many are left out', () => {
    const moves = [
      { fromClassId: CLASS_A, to: CLASS_B, studentIds: [PUPIL] },
      { fromClassId: CLASS_B, to: 'GRADUATED', studentIds: [PUPIL] },
    ];

    expect(lines({ moves }, forDirector, { 'moves.0.studentIds': 12, moves: 3 })).toEqual([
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
      forDirector,
    );

    expect(changes).toEqual([
      expect.objectContaining({ label: 'Notes libres', isKept: false }),
      expect.objectContaining({ label: 'Type', before: 'Incendie', after: 'Autre', isKept: true }),
    ]);
  });

  it('say what became of a fee, and of what families owe for it', () => {
    const assigned = {
      feeTypeId: UNKNOWN,
      name: 'Scolarité',
      schoolYear: '2026-2027',
      classId: CLASS_A,
      amountPerStudent: 150,
      advanceAmount: 0,
      installments: [
        { dueDate: '2026-10-05', amount: 75.5 },
        { dueDate: '2026-11-05', amount: 74.5 },
      ],
      skipped: 3,
      assignmentIds: [UNKNOWN],
    };
    expect(lines(assigned)).toEqual([
      ['Classe', 'CP A'],
      ['Nom', 'Scolarité'],
      ['Année scolaire', '2026-2027'],
      ['Montant par élève', '150'],
      ['Avance', '0'],
      [
        'Échéances',
        'Échéance : 05/10/2026 ; Montant : 75,5',
        'Échéance : 05/11/2026 ; Montant : 74,5',
      ],
      ['Laissés de côté', '3'],
    ]);

    expect(lines({ category: 'DIVERS', recurrence: 'MONTHLY', level: 'CP' })).toEqual([
      ['Niveau', 'CP'],
      ['Catégorie', 'Divers'],
      ['Fréquence', 'Chaque mois'],
    ]);
    expect(
      lines({ sent: 12, withoutPhone: 2, skipped: { recentlyReminded: 1, left: 0 }, amount: 640 }),
    ).toEqual([
      ['Élèves relancés', '12'],
      ['Sans téléphone', '2'],
      ['Montant', '640'],
      ['Laissés de côté', "Déjà relancés depuis moins d'un jour : 1 ; Partis : 0"],
    ]);
    expect(lines({ studentId: PUPIL, openBalance: 'cancel', due: 80, upcoming: 320 })).toEqual([
      ['Élève', 'Lina Haddad'],
      ['Ce qui restait à payer', 'Échéances à venir annulées'],
      ['Déjà dû', '80'],
      ['À venir', '320'],
    ]);
  });

  it('leave out what means nothing to a school, and show it to the platform', () => {
    const details = { objectKey: 'exports/1.zip', sessionId: UNKNOWN, warpFactor: 9 };

    expect(lines(details)).toEqual([['warpFactor', '9']]);
    expect(lines(details, forPlatform)).toEqual([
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
    [{ rowCount: 32, studentIds: [PUPIL] }, { text: '32 élèves' }],
    [{ entity: 'bus-routes', imported: 4 }, { text: 'Lignes de bus' }],
    [{ sessionId: UNKNOWN }, null],
  ])('%j', (details, expected) => {
    expect(subjectOf(trace(details), forDirector)).toEqual(expected);
  });
});
