import { Button } from '@/components/ui/button';
import type { ImportResult, SkippedPerson } from '@/lib/api/imports';
import { ROLE_NAMES } from '@/lib/school/role-names';
import { cn } from '@/lib/utils';

import { NewAccounts } from './new-accounts';

const HEAD = 'px-3 py-2 text-start text-xs font-semibold text-muted-foreground';

const plural = (count: number, one: string, many = `${one}s`) =>
  `${count.toLocaleString('fr')} ${count > 1 ? many : one}`;
const lines = (count: number) => plural(count, 'ligne');

interface Props {
  report: ImportResult;
  isImporting: boolean;
  onImport: () => void;
}

/** What the lines of the file become, and the button that makes it so. */
export function ImportReport({ report, isImporting, onImport }: Props) {
  const { dryRun, errors, toImport, ignoredColumns, accounts } = report;
  const isDone = !dryRun && errors.length === 0;
  const advice = adviceOn(report, isDone);
  return (
    <>
      <section className="space-y-4 rounded-lg border bg-card p-6">
        <div role="status" className="space-y-1">
          <h2 className="text-lg font-semibold">{summaryOf(report, isDone)}</h2>
          {advice && <p className="text-sm text-muted-foreground">{advice}</p>}
        </div>
        {ignoredColumns.length > 0 && (
          <p className="text-sm text-muted-foreground">
            Colonnes non reconnues, laissées de côté : {ignoredColumns.join(', ')}.
          </p>
        )}
        {dryRun && errors.length === 0 && toImport > 0 && (
          <Button type="button" disabled={isImporting} onClick={onImport}>
            {isImporting ? 'Import en cours…' : `Importer ${lines(toImport)}`}
          </Button>
        )}
        <Remarks report={report} />
      </section>
      {accounts && accounts.length > 0 && (
        <NewAccounts accounts={accounts} listId={report.entity} />
      )}
    </>
  );
}

function summaryOf({ imported, errors, toImport, valid }: ImportResult, isDone: boolean): string {
  if (isDone) return plural(imported, 'ligne importée', 'lignes importées');
  const known = valid - toImport;
  return [
    errors.length > 0 && `${lines(errors.length)} à corriger`,
    toImport > 0 && `${lines(toImport)} à importer`,
    known > 0 && plural(known, 'déjà enregistrée', 'déjà enregistrées'),
  ]
    .filter(Boolean)
    .join(', ');
}

function adviceOn({ errors, notices, toImport }: ImportResult, isDone: boolean): string | null {
  if (isDone) return null;
  if (errors.length > 0) {
    return 'Rien n’est enregistré tant qu’il reste une erreur. Corrigez ces lignes dans votre fichier, puis choisissez-le de nouveau.';
  }
  if (toImport === 0) return 'Il n’y a rien à importer : votre école a déjà tout cela.';
  return notices.length > 0
    ? 'Rien n’est encore enregistré. Lisez les remarques, puis importez.'
    : 'Rien n’est encore enregistré.';
}

type Remark = { row: number; message: string; result: string; isWrong?: boolean };

function whyLeftAside({ email, reason, role }: SkippedPerson): string {
  if (reason === 'DUPLICATE_ROW') return `${email} est déjà sur une autre ligne.`;
  if (reason === 'ACCOUNT_DEACTIVATED') {
    return `${email} a un compte fermé : rouvrez-le au lieu d’en créer un autre.`;
  }
  return `${email} a déjà un compte${role ? ` (${ROLE_NAMES[role].toLowerCase()})` : ''}.`;
}

/** The lines to correct first, then the others, as they come in the file. */
function Remarks({ report: { errors, notices, skipped = [] } }: { report: ImportResult }) {
  const inOrder = (a: Remark, b: Remark) => a.row - b.row;
  const remarks: Remark[] = [
    ...errors.map((error) => ({ ...error, result: 'À corriger', isWrong: true })).sort(inOrder),
    ...[
      ...notices.map((notice) => ({ ...notice, result: 'À savoir' })),
      ...skipped.map((person) => ({
        row: person.row,
        message: whyLeftAside(person),
        result: 'Laissée de côté',
      })),
    ].sort(inOrder),
  ];
  if (remarks.length === 0) return null;
  return (
    <div className="max-h-96 overflow-auto rounded border" tabIndex={0} role="group">
      <table className="min-w-full text-sm" aria-label="Remarques par ligne">
        <thead className="sticky top-0 bg-muted">
          <tr>
            {['Ligne', 'Résultat', 'Remarque'].map((title) => (
              <th key={title} scope="col" className={HEAD}>
                {title}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y">
          {remarks.map(({ row, message, result, isWrong }) => (
            <tr key={`${row} ${message}`}>
              <td className="px-3 py-2 tabular-nums">{row}</td>
              <td
                className={cn(
                  'whitespace-nowrap px-3 py-2',
                  isWrong && 'font-medium text-destructive',
                )}
              >
                {result}
              </td>
              <td className="px-3 py-2">{message}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
