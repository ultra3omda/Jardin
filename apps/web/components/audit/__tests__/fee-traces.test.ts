import { renderHook } from '@testing-library/react';
import { createElement, Fragment } from 'react';
import { describe, expect, it } from 'vitest';

import { inLocale } from '@/lib/test-utils/in-locale';

import { describeTrace, type Trace } from '../describe-trace';
import { useWords } from '../use-words';

const PUPIL = 'a'.repeat(24);
const CLASS_A = 'b'.repeat(24);
/** What the journal has no name for: an assignment, a fee of the catalogue. */
const UNNAMED = 'z'.repeat(24);
const NAMES = { [PUPIL]: 'Lina Haddad', [CLASS_A]: 'CP A' };

/** What a French director reads: each detail, then what it says. */
function lines(details: Trace['details'], about: Partial<Trace> = {}): string[][] {
  const { result } = renderHook(() => useWords(), {
    wrapper: ({ children }) => inLocale(createElement(Fragment, null, children), 'fr'),
  });
  const words = { ...result.current, names: NAMES };
  const { lines: said } = describeTrace({ details, listLengths: {}, ...about }, words);
  return said.map(({ label, texts }) => [label, ...texts]);
}

describe('The traces of the fees', () => {
  it('say which class was given a fee, in how many times, and who had it already', () => {
    const assigned = {
      feeTypeId: UNNAMED,
      name: 'Scolarité',
      schoolYear: '2026-2027',
      classId: CLASS_A,
      amountPerStudent: 150,
      advanceAmount: 0,
      installments: [
        { dueDate: '2026-10-05', amount: 75.5 },
        { dueDate: '2026-11-05', amount: 74.5 },
      ],
      created: 22,
      skipped: 3,
      assignmentIds: [UNNAMED],
    };
    expect(lines(assigned, { action: 'fee.assigned' })).toEqual([
      ['Classe', 'CP A'],
      ['Nom', 'Scolarité'],
      ['Année scolaire', '2026-2027'],
      ['Montant par élève', '150,000'],
      ['Avance', '0,000'],
      [
        'Échéances',
        'Échéance : 05/10/2026 ; Montant : 75,500',
        'Échéance : 05/11/2026 ; Montant : 74,500',
      ],
      ['Ont reçu le frais', '22'],
      ["L'avaient déjà", '3'],
    ]);

    expect(lines({ category: 'DIVERS', recurrence: 'MONTHLY', level: 'CP' })).toEqual([
      ['Niveau', 'CP'],
      ['Fréquence', 'Chaque mois'],
      ['Catégorie', 'Divers'],
    ]);
  });

  it('name those who received a fee when the whole class did not, thirty at most', () => {
    const chosen = { classId: CLASS_A, studentIds: [PUPIL], created: 1, skipped: 0 };
    expect(lines(chosen, { action: 'fee.assigned' })).toEqual([
      ['Élèves', 'Lina Haddad'],
      ['Classe', 'CP A'],
      ['Ont reçu le frais', '1'],
      ["L'avaient déjà", '0'],
    ]);

    const [names] = lines(
      { studentIds: Array(30).fill(PUPIL) },
      { action: 'fee.assigned', listLengths: { studentIds: 34 } },
    );
    expect(names[1]).toMatch(/^Lina Haddad, .*Lina Haddad et 4 autres$/);
  });

  it('call the accounts of a new school what they were called', () => {
    expect(lines({ created: 4, skipped: 1 }, { action: 'admin.tenant.accounts' })).toEqual([
      ['Créés', '4'],
      ['Laissés de côté', '1'],
    ]);
  });

  it('say who was reminded, and who was not', () => {
    expect(
      lines({
        sent: 12,
        withoutPhone: 2,
        outOfReach: [PUPIL],
        withoutParent: [PUPIL],
        skipped: { recentlyReminded: 1, left: 0 },
        amount: 640,
      }),
    ).toEqual([
      ['Élèves dont les parents sont relancés', '12'],
      ['Sans téléphone', '2'],
      ['Sans SMS, e-mail ni notification', 'Lina Haddad'],
      ['Sans parent rattaché', 'Lina Haddad'],
      ['Montant', '640,000'],
      ['Laissés de côté', "Déjà relancés depuis moins d'un jour : 1 ; Partis : 0"],
    ]);
    // As it was written before those nothing gets to were named.
    expect(lines({ outOfReach: 1 })).toEqual([['Sans SMS, e-mail ni notification', '1']]);
  });

  it('say what an archived pupil no longer owes, then what they owe again', () => {
    const takenBack = {
      assignmentId: UNNAMED,
      feeTypeId: UNNAMED,
      feeName: 'Cantine',
      totalAmount: 80,
      installments: [{ label: 'Tranche 2', dueDate: '2027-01-05', amount: 320 }],
    };
    const archived = { studentId: PUPIL, openBalance: 'cancel', due: 80, upcoming: 320 };
    expect(lines({ ...archived, takenBack: [takenBack] })).toEqual([
      ['Élève', 'Lina Haddad'],
      ['Ce qui restait à payer', 'Échéances à venir annulées'],
      ['Déjà dû', '80,000'],
      ['À venir', '320,000'],
      [
        'Échéances annulées',
        'Frais : Cantine ; Montant total : 80,000 ; Échéances : Échéance : 05/01/2027 ; Libellé : Tranche 2 ; Montant : 320,000',
      ],
    ]);

    expect(lines({ studentId: PUPIL, owedAgain: { count: 1, amount: 320 } })).toEqual([
      ['Élève', 'Lina Haddad'],
      ['De nouveau à régler', 'Nombre : 1 ; Montant : 320,000'],
    ]);
  });
});
