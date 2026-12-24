import { describe, expect, it } from 'vitest';

import type { ImportPlan } from './plan';
import type { GapCode, Remark } from './remarks';
import { reportOn } from './report';

const PLAN: ImportPlan = {
  year: { schoolYear: '2026-2027', origin: 'export', isUnusual: false },
  groups: {
    create: [{ id: 'c1', name: 'Les Essais', level: '3 ans' }],
    classOf: () => null,
    remarks: [],
  },
  pupils: { pupils: [], create: [], update: [], remarks: [] },
  families: { create: [], rename: [], links: [], remarks: [] },
  teachers: { create: [], update: [], remarks: [] },
  payments: { create: [], repair: [], remarks: [] },
  sums: [
    {
      method: 'cash',
      read: { count: 10, millimes: 1_000_000 },
      created: { count: 3, millimes: 300_500 },
      unmatched: { count: 1, millimes: 80_000 },
      repaired: 2,
    },
  ],
  remarks: [],
};

const UNMATCHED: Remark[] = [
  { code: 'unmatched-payments', item: 'cash#4 80.000 TND (aucun élève de ce nom)' },
  { code: 'unmatched-payments', item: 'cash#9 20.000 TND (aucun élève de ce nom)' },
];
const GUESSED: Remark[] = [
  { code: 'guessed-names', item: 'élève#101' },
  { code: 'guessed-names', item: 'élève#102' },
];

function report(
  remarks: Remark[] = [],
  accepted: [GapCode, number][] = [],
  apply = false,
): ReturnType<typeof reportOn> {
  return reportOn(
    { ...PLAN, remarks },
    { tenantId: 'cm0school', accepted: new Map(accepted), apply },
  );
}

describe('reportOn', () => {
  it('says what is written, and where', () => {
    const { text } = report();

    expect(text).toContain("Simulation : rien n'est écrit.");
    expect(text).toContain('École cm0school, année scolaire 2026-2027 (celle de l’export)');
    expect(text).toMatch(/^ +1 {2}nouvelles classes$/m);
    expect(text).toContain('Espèces : 10 lignes lues, 1000.000 TND');
    expect(text).toMatch(/^ +3 {2}nouveaux paiements, 300.500 TND$/m);
    // What the file holds, less what is new and what has no pupil.
    expect(text).toMatch(/^ +6 {2}déjà dans Klasso, 619.500 TND \(2 complétés\)$/m);
    expect(text).toMatch(/^ +1 {2}sans élève, 80.000 TND$/m);
  });

  it('is good when there is nothing to accept, whatever there is to look at', () => {
    const { text, isAccepted } = report(GUESSED);

    expect(isAccepted).toBe(true);
    expect(text).toContain('guessed-names : 2');
    expect(text).toContain('élève#101, élève#102');
    expect(text).toMatch(/Verdict : .*peut être lancé/);
  });

  it('is bad while a gap is not accepted, and says how to accept it', () => {
    const { text, isAccepted } = report([...GUESSED, ...UNMATCHED]);

    expect(isAccepted).toBe(false);
    expect(text).toContain('cash#4 80.000 TND (aucun élève de ce nom)\n');
    expect(text).toMatch(/Verdict : .*refusé/);
    expect(text).toContain('--accept unmatched-payments:2');
  });

  it('takes an acceptance for the number it was given for, or fewer', () => {
    expect(report(UNMATCHED, [['unmatched-payments', 1]]).isAccepted).toBe(false);
    expect(report(UNMATCHED, [['unmatched-payments', 2]]).isAccepted).toBe(true);
    expect(report(UNMATCHED, [['unmatched-payments', 5]]).isAccepted).toBe(true);
    expect(report(UNMATCHED, [['cheque-dates', 2]]).isAccepted).toBe(false);
  });

  it('says that the import is done, or that it did not start', () => {
    expect(report([], [], true).text).toMatch(/Import réel[^]*Verdict : import terminé/);

    const refused = report(UNMATCHED, [], true);
    expect(refused.isAccepted).toBe(false);
    expect(refused.text).toMatch(/Verdict : import refusé, rien n'a été écrit/);
  });
});
