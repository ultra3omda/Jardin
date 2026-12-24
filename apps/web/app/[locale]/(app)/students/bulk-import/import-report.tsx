import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/routing';
import type { BulkImportResponse, ImportedRow } from '@/lib/api/students';
import type { TextsOf } from '@/lib/i18n/texts-of';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { cn } from '@/lib/utils';

const HEAD = 'px-3 py-2 text-start text-xs font-semibold text-muted-foreground';

interface Props {
  report: BulkImportResponse;
  isImporting: boolean;
  onImport: () => void;
}

/** What every line of the file becomes, and the button that makes it so. */
export function ImportReport({ report, isImporting, onImport }: Props) {
  const t = useSchoolTexts('students.import');
  const { list } = useFormats();
  const isDone = !report.dryRun && report.errors.length === 0;
  const canImport = report.dryRun && report.errors.length === 0 && report.valid > 0;
  return (
    <section className="space-y-4 rounded-lg border bg-card p-6">
      <div role="status" className="space-y-1">
        <h2 className="text-lg font-semibold">
          {isDone ? t('done', { count: report.imported }) : list(whatIsInIt(report, t))}
        </h2>
        <p className="text-sm text-muted-foreground">
          {isDone ? t('whatIsLeft') : adviceOn(report, t)}
        </p>
      </div>
      {report.ignoredColumns.length > 0 && (
        <p className="text-sm text-muted-foreground">
          {t('ignored', { columns: list(report.ignoredColumns) })}
        </p>
      )}
      {isDone && (
        <Button asChild size="sm">
          <Link href="/students">{t('seeList')}</Link>
        </Button>
      )}
      {canImport && (
        <Button type="button" disabled={isImporting} onClick={onImport}>
          {isImporting ? t('running') : t('confirm', { count: report.valid })}
        </Button>
      )}
      {report.rows.length > 0 && <Verdicts rows={report.rows} />}
    </section>
  );
}

type Texts = TextsOf<'students.import'>;

/** How many lines to correct, how many pupils to enrol, how many already there. */
function whatIsInIt({ errors, valid, known }: BulkImportResponse, t: Texts): string[] {
  return [
    errors.length > 0 ? t('toCorrect', { count: errors.length }) : '',
    valid > 0 ? t('toEnrol', { count: valid }) : '',
    known > 0 ? t('known', { count: known }) : '',
  ].filter(Boolean);
}

function adviceOn({ errors, valid }: BulkImportResponse, t: Texts): string {
  if (errors.length > 0) return t('correctFirst');
  return valid > 0 ? t('checkFirst') : t('allKnown');
}

/** Lines to correct first, then those with a remark, then the others, as they come in the file. */
const rankOf = ({ verdict, messages }: ImportedRow) =>
  verdict === 'error' ? 0 : messages.length > 0 ? 1 : 2;

function Verdicts({ rows }: { rows: ImportedRow[] }) {
  const t = useSchoolTexts('students.import');
  const tFields = useSchoolTexts('fields');
  const sorted = [...rows].sort((a, b) => rankOf(a) - rankOf(b) || a.row - b.row);
  return (
    <div
      className="relative max-h-96 overflow-auto rounded border"
      tabIndex={0}
      role="group"
      aria-label={t('perLine')}
    >
      <table className="min-w-full text-sm" aria-label={t('perLine')}>
        <thead className="sticky top-0 bg-muted">
          <tr>
            {[t('line'), tFields('name'), t('result'), t('remarks')].map((column) => (
              <th key={column} scope="col" className={HEAD}>
                {column}
              </th>
            ))}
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
                {t(`verdicts.${line.verdict}`)}
              </td>
              <td className="space-y-1 px-3 py-2">
                {line.messages.map((message) => (
                  <p key={message}>{message}</p>
                ))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
