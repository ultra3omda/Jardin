import { describe, expect, it } from 'vitest';

import { clientSources } from '@/lib/api/__tests__/client-sources';

/** A row that leads to a page: `<Tr href=…>`, or the row of the money tables, `<DataRow href=…>`. */
const ROW_WITH_A_PAGE = /<(?:Tr|DataRow)\b[^>]*?\bhref=/gs;
/** The link of such a row, in the cell that names it. */
const LINK_IN_THE_ROW = /<RowLink\b/g;
/** Where the row and its link are made, and shown in a comment. */
const THE_TABLES = ['components/ui/data-table.tsx', 'components/crud/data-table.tsx'];

/**
 * A row that opens by a click says nothing to a screen reader, is in no list of links, and has no
 * « open in a new tab »: each one carries a real link to the same page, in the cell that names it.
 */
describe('The rows that lead to a page', () => {
  const pages = clientSources
    .filter(({ path }) => !THE_TABLES.includes(path))
    .map(({ path, code }) => ({
      path,
      rows: code.match(ROW_WITH_A_PAGE)?.length ?? 0,
      links: code.match(LINK_IN_THE_ROW)?.length ?? 0,
    }))
    .filter(({ rows }) => rows > 0);

  it('are found, the invoices and the pupils among them', () => {
    const paths = pages.map(({ path }) => path);
    expect(paths).toContain('app/[locale]/(app)/billing/_components/invoice-table.tsx');
    expect(paths).toContain('app/[locale]/(app)/students/students-table.tsx');
  });

  it('each hold a real link to that page, for the keyboard and for a screen reader', () => {
    expect(pages.filter(({ rows, links }) => links < rows).map(({ path }) => path)).toEqual([]);
  });
});
