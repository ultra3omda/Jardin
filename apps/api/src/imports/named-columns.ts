import type { ImportColumn, ImportEntity } from './import-types';
import { type ColumnTexts, everyTitleOf, type ImportTexts } from './texts';

/** A column as its reader knows it. */
export interface NamedColumn extends ImportColumn, ColumnTexts {
  /** Every title it may have in a file, in any language. */
  titles: string[];
}

export function namedColumns(
  { id, columns }: Pick<ImportEntity, 'columns' | 'id'>,
  { lists }: ImportTexts,
): NamedColumn[] {
  const texts: Record<string, ColumnTexts | undefined> = lists[id].columns;
  return columns.map((column) => ({
    label: column.key,
    example: '',
    ...column,
    ...texts[column.key],
    titles: everyTitleOf(id, column.key),
  }));
}
