import type { ImportContext, ImportRow, RecordsEntity, WrittenRecord } from '../import-types';
import { namedColumns } from '../named-columns';
import { readRows, type RowSchema } from '../read-rows';

/** Something to say about a line, and the column it is about when it is about one. */
export type Said = string | { column: string; remark: string };

/**
 * What becomes of a line: refused, written, or neither when the school already
 * has it. An import adds what is missing: apart from the diets, what the school
 * has set itself is only changed on its own screen.
 */
export interface Verdict {
  error?: Said;
  /** What the person should know before importing. */
  notice?: Said | undefined;
  write?: (() => Promise<WrittenRecord>) | undefined;
}

interface RecordsDefinition<TRow> extends Omit<RecordsEntity, 'examine' | 'kind'> {
  rowSchema: RowSchema<TRow>;
  /** Reads once what the school has, then gives the verdict on each line. Writes nothing. */
  judge: (
    rows: readonly ImportRow<TRow>[],
    context: ImportContext,
  ) => Promise<(line: ImportRow<TRow>) => Verdict>;
}

/** An importable entity, the type of its lines being its own business. */
export function recordsEntity<TRow>(definition: RecordsDefinition<TRow>): RecordsEntity {
  const { id, roles, columns, rowSchema, judge } = definition;
  return {
    kind: 'records',
    id,
    roles,
    columns,
    async examine(sheet, context) {
      const { texts } = context;
      const reader = { columns: namedColumns(definition, texts), rowSchema };
      const { rows, errors, ignoredColumns, titleOf } = readRows(reader, sheet, texts);
      const verdictOn = await judge(rows, context);
      const verdicts = rows.map((line) => ({ row: line.row, ...verdictOn(line) }));

      const remark = (row: number, said: Said | undefined) => {
        if (!said) return [];
        const message =
          typeof said === 'string' ? said : texts.titled(titleOf(said.column), said.remark);
        return [{ row, message }];
      };
      const refused = verdicts.flatMap(({ row, error }) => remark(row, error));
      const writes = verdicts.flatMap(({ write }) => (write ? [write] : []));
      return {
        errors: [...errors, ...refused].sort((a, b) => a.row - b.row),
        notices: verdicts.flatMap(({ row, notice }) => remark(row, notice)),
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
