import type { ImportContext, ImportRow, RecordsEntity, WrittenRecord } from '../import-types';
import { readRows, type RowsReader } from '../read-rows';

/**
 * What becomes of a line: refused, written, or neither when the school already
 * has it. An import adds what is missing: apart from the diets, what the school
 * has set itself is only changed on its own screen.
 */
export interface Verdict {
  error?: string;
  /** What the person should know before importing. */
  notice?: string | undefined;
  write?: (() => Promise<WrittenRecord>) | undefined;
}

interface RecordsDefinition<TRow>
  extends Omit<RecordsEntity, 'kind' | 'examine' | 'columns'>, RowsReader<TRow> {
  /** Reads once what the school has, then gives the verdict on each line. Writes nothing. */
  judge: (
    rows: readonly ImportRow<TRow>[],
    context: ImportContext,
  ) => Promise<(line: ImportRow<TRow>) => Verdict>;
}

/** An importable entity, the type of its lines being its own business. */
export function recordsEntity<TRow>(definition: RecordsDefinition<TRow>): RecordsEntity {
  const { id, label, roles, columns, judge } = definition;
  return {
    kind: 'records',
    id,
    label,
    roles,
    columns,
    async examine(sheet, context) {
      const { rows, errors, ignoredColumns } = readRows(definition, sheet);
      const verdictOn = await judge(rows, context);
      const verdicts = rows.map((line) => ({ row: line.row, ...verdictOn(line) }));

      const refused = verdicts.flatMap(({ row, error }) =>
        error ? [{ row, message: error }] : [],
      );
      const writes = verdicts.flatMap(({ write }) => (write ? [write] : []));
      return {
        errors: [...errors, ...refused].sort((a, b) => a.row - b.row),
        notices: verdicts.flatMap(({ row, notice }) => (notice ? [{ row, message: notice }] : [])),
        ignoredColumns,
        toImport: writes.length,
        async write() {
          const written: WrittenRecord[] = [];
          for (const write of writes) written.push(await write());
          return written;
        },
      };
    },
  };
}

/** Finds the lines that name again what an earlier line named, and gives that line. */
export function earlierLines(): (key: string, row: number) => number | undefined {
  const firstLine = new Map<string, number>();
  return (key, row) => {
    const earlier = firstLine.get(key);
    if (earlier === undefined) firstLine.set(key, row);
    return earlier;
  };
}

/** Said of a line that only repeats an earlier one. */
export const repeats = (earlier: number): string =>
  `Déjà à la ligne ${earlier} : celle-ci est ignorée.`;
