import { inDinars } from './cells';
import type { ImportYear } from './import-year';
import type { PaymentMethod } from './payment-rows';
import type { ImportPlan, PaymentSums } from './plan';
import { type GapCode, GAPS, type NoteCode, NOTES, type Remark } from './remarks';

export interface ReportContext {
  tenantId: string;
  /** The gaps accepted, and how many of each. */
  accepted: ReadonlyMap<GapCode, number>;
  apply: boolean;
}

export interface ImportReport {
  /** For a public log: counts, amounts and ids. Never a name, a phone nor an address. */
  text: string;
  /** Whether the import may be written. */
  isAccepted: boolean;
}

const YEAR_ORIGINS: Record<ImportYear['origin'], string> = {
  given: 'donnée au lancement',
  export: 'celle de l’export',
  payments: 'celle du dernier paiement',
  today: 'celle d’aujourd’hui',
};

const SPREADSHEETS: Record<PaymentMethod, string> = { cash: 'Espèces', cheque: 'Chèques' };
const COUNT_WIDTH = 6;

export function reportOn(plan: ImportPlan, context: ReportContext): ImportReport {
  const { tenantId, accepted, apply } = context;
  const gaps = section(plan.remarks, GAPS);
  const notes = section(plan.remarks, NOTES);
  const isAccepted = gaps.every(({ code, items }) => items.length <= (accepted.get(code) ?? 0));
  const { schoolYear, origin } = plan.year;
  return {
    isAccepted,
    text: [
      apply ? 'Import réel.' : "Simulation : rien n'est écrit.",
      `École ${tenantId}, année scolaire ${schoolYear} (${YEAR_ORIGINS[origin]})`,
      '',
      ...figures(plan),
      ...plan.sums.flatMap(paymentFigures),
      ...paragraphs('À corriger dans EducaKids, ou à accepter', gaps, '\n    '),
      ...paragraphs('À vérifier dans Klasso', notes, ', '),
      '',
      verdict(isAccepted, apply, acceptanceOf(gaps)),
    ].join('\n'),
  };
}

interface Section<Code> {
  code: Code;
  meaning: string;
  items: string[];
}

/** The remarks of one kind, in the order of its list. */
function section<Code extends GapCode | NoteCode>(
  remarks: readonly Remark[],
  meanings: Readonly<Record<Code, string>>,
): Section<Code>[] {
  return (Object.keys(meanings) as Code[])
    .map((code) => ({
      code,
      meaning: meanings[code],
      items: remarks.filter((remark) => remark.code === code).map(({ item }) => item),
    }))
    .filter(({ items }) => items.length > 0);
}

function figures({ groups, pupils, families, teachers }: ImportPlan): string[] {
  const unchanged = pupils.pupils.length - pupils.create.length - pupils.update.length;
  return [
    figure(groups.create.length, 'nouvelles classes'),
    figure(pupils.create.length, 'nouveaux élèves'),
    figure(pupils.update.length, 'élèves mis à jour'),
    figure(unchanged, 'élèves inchangés'),
    figure(families.create.length, 'nouveaux comptes parents'),
    figure(families.links.length, 'élèves rattachés à un parent'),
    figure(families.rename.length, 'comptes parents nommés d’après leur famille'),
    figure(teachers.create.length, 'nouveaux enseignants'),
    figure(teachers.update.length, 'enseignants complétés'),
  ];
}

function paymentFigures({ method, read, created, unmatched, repaired }: PaymentSums): string[] {
  const known = {
    count: read.count - created.count - unmatched.count,
    millimes: read.millimes - created.millimes - unmatched.millimes,
  };
  return [
    '',
    `${SPREADSHEETS[method]} : ${read.count} ${read.count > 1 ? 'lignes lues' : 'ligne lue'}, ${amount(read)}`,
    figure(created.count, `nouveaux paiements, ${amount(created)}`),
    figure(known.count, `déjà dans Klasso, ${amount(known)} (${repaired} complétés)`),
    figure(unmatched.count, `sans élève, ${amount(unmatched)}`),
  ];
}

function figure(count: number, label: string): string {
  return `${String(count).padStart(COUNT_WIDTH)}  ${label}`;
}

function amount({ millimes }: { millimes: number }): string {
  return `${inDinars(millimes)} TND`;
}

function paragraphs(
  title: string,
  sections: readonly Section<string>[],
  separator: string,
): string[] {
  if (sections.length === 0) return [];
  return [
    '',
    title,
    ...sections.flatMap(({ code, meaning, items }) => [
      `  ${code} : ${items.length} — ${meaning}`,
      `    ${items.join(separator)}`,
    ]),
  ];
}

function acceptanceOf(gaps: readonly Section<GapCode>[]): string {
  return gaps.map(({ code, items }) => `${code}:${items.length}`).join(',');
}

function verdict(isAccepted: boolean, apply: boolean, acceptance: string): string {
  if (isAccepted) {
    return apply
      ? 'Verdict : import terminé.'
      : "Verdict : l'import peut être lancé avec les mêmes options.";
  }
  const refusal = apply
    ? "Verdict : import refusé, rien n'a été écrit."
    : "Verdict : l'import serait refusé.";
  return `${refusal} Corrigez EducaKids et refaites l'export, ou acceptez ces écarts :\n  --accept ${acceptance}`;
}
