import type { Route } from 'next';

import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/routing';
import type { BulkImportResponse, ImportedRow, ImportVerdict } from '@/lib/api/students';
import { useSchoolTerms, type SchoolTerms } from '@/lib/school/use-school-terms';
import { cn } from '@/lib/utils';

const VERDICTS: Record<ImportVerdict, string> = {
  error: 'À corriger',
  new: 'Nouveau',
  known: 'Déjà inscrit',
};
const HEAD = 'px-3 py-2 text-start text-xs font-semibold text-muted-foreground';

interface Props {
  report: BulkImportResponse;
  isImporting: boolean;
  onImport: () => void;
}

/** What every line of the file becomes, and the button that makes it so. */
export function ImportReport({ report, isImporting, onImport }: Props) {
  const terms = useSchoolTerms();
  const isDone = !report.dryRun && report.errors.length === 0;
  const canImport = report.dryRun && report.errors.length === 0 && report.valid > 0;
  return (
    <section className="space-y-4 rounded-lg border bg-card p-6">
      <div role="status" className="space-y-1">
        <h2 className="text-lg font-semibold">{summaryOf(report, isDone, terms)}</h2>
        <p className="text-sm text-muted-foreground">{adviceOn(report, isDone, terms)}</p>
      </div>
      {report.ignoredColumns.length > 0 && (
        <p className="text-sm text-muted-foreground">
          Colonnes non reconnues, laissées de côté : {report.ignoredColumns.join(', ')}.
        </p>
      )}
      {isDone && (
        <Button asChild size="sm">
          <Link href={'/students' as Route}>Voir la liste</Link>
        </Button>
      )}
      {canImport && (
        <Button type="button" disabled={isImporting} onClick={onImport}>
          {isImporting ? 'Import en cours…' : `Importer ${countOf(report.valid, terms)}`}
        </Button>
      )}
      {report.rows.length > 0 && <Verdicts rows={report.rows} />}
    </section>
  );
}

const plural = (count: number, word: string) => (count > 1 ? `${word}s` : word);

const countOf = (count: number, { student, students }: SchoolTerms) =>
  `${count} ${(count > 1 ? students : student).toLowerCase()}`;

function summaryOf(report: BulkImportResponse, isDone: boolean, terms: SchoolTerms): string {
  const { imported, valid, known, errors } = report;
  if (isDone) return `${countOf(imported, terms)} ${plural(imported, 'importé')}`;
  const parts = [
    errors.length > 0 && `${errors.length} ${plural(errors.length, 'ligne')} à corriger`,
    valid > 0 && `${countOf(valid, terms)} à inscrire`,
    known > 0 && `${countOf(known, terms)} déjà ${plural(known, 'inscrit')}`,
  ];
  return parts.filter(Boolean).join(', ');
}

function adviceOn(report: BulkImportResponse, isDone: boolean, terms: SchoolTerms): string {
  if (isDone) return 'Les remarques ci-dessous disent ce qui reste à faire.';
  if (report.errors.length > 0) {
    return 'Rien n’est enregistré tant qu’il reste une erreur. Corrigez ces lignes dans votre fichier, puis choisissez-le de nouveau.';
  }
  return report.valid > 0
    ? 'Rien n’est encore enregistré. Vérifiez les remarques, puis importez.'
    : `Tous ces ${terms.students.toLowerCase()} sont déjà inscrits : il n’y a rien à importer.`;
}

/** Lines to correct first, then those with a remark, then the others, as they come in the file. */
const rankOf = ({ verdict, messages }: ImportedRow) =>
  verdict === 'error' ? 0 : messages.length > 0 ? 1 : 2;

function Verdicts({ rows }: { rows: ImportedRow[] }) {
  const sorted = [...rows].sort((a, b) => rankOf(a) - rankOf(b) || a.row - b.row);
  return (
    <div className="max-h-96 overflow-auto rounded border" tabIndex={0} role="group">
      <table className="min-w-full text-sm" aria-label="Résultat par ligne">
        <thead className="sticky top-0 bg-muted">
          <tr>
            <th scope="col" className={HEAD}>
              Ligne
            </th>
            <th scope="col" className={HEAD}>
              Nom
            </th>
            <th scope="col" className={HEAD}>
              Résultat
            </th>
            <th scope="col" className={HEAD}>
              Remarques
            </th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {sorted.map((line) => (
            <tr key={line.row}>
              <td className="px-3 py-2 tabular-nums">{line.row}</td>
              <td className="px-3 py-2 font-medium">{line.name}</td>
              <td
                className={cn(
                  'whitespace-nowrap px-3 py-2',
                  line.verdict === 'error' && 'font-medium text-destructive',
                )}
              >
                {VERDICTS[line.verdict]}
              </td>
              <td className="px-3 py-2">{line.messages.join(' ; ')}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
