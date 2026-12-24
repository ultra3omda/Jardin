import { BYTE_ORDER_MARK } from '@ecole-saas/shared';

import { saveFile } from './save-file';

export { toCsv, type CsvColumn } from '@ecole-saas/shared';

export function downloadCsv(filename: string, csv: string): void {
  saveFile(new Blob([BYTE_ORDER_MARK, csv], { type: 'text/csv;charset=utf-8;' }), filename);
}
