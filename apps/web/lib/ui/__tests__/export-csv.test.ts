import { describe, it, expect } from 'vitest';
import { toCsv } from '@/lib/ui/export-csv';

interface Row {
  a: string;
  b: number;
}
const cols = [
  { header: 'A', value: (r: Row) => r.a },
  { header: 'B', value: (r: Row) => r.b },
];

/** The first cell of the only line of a file with one row. */
const cell = (value: unknown): string =>
  toCsv([{ value }], [{ header: 'Valeur', value: (r: { value: unknown }) => r.value }]).split(
    '\n',
  )[1]!;

describe('toCsv', () => {
  it('separates the columns with semicolons, as a French Excel expects', () => {
    expect(toCsv([{ a: 'x', b: 1 }], cols)).toBe('A;B\nx;1');
  });

  it('quotes a value that contains the separator, a quote or a line break', () => {
    expect(cell('a;b')).toBe('"a;b"');
    expect(cell('he said "hi"')).toBe('"he said ""hi"""');
    expect(toCsv([{ a: 'one\r\ntwo', b: 2 }], cols)).toBe('A;B\n"one\r\ntwo";2');
  });

  it('leaves a comma alone, since it separates nothing', () => {
    expect(cell('12, rue des Jasmins')).toBe('12, rue des Jasmins');
  });

  it.each(['=1+1', '+216 20 000 000', '-2+3', '@SUM(A1)', '\t=1+1', '\r=1+1'])(
    'writes %j as text, so that a spreadsheet never runs it',
    (value) => {
      expect(cell(value).replace(/^"|"$/g, '')).toBe(`'${value}`);
    },
  );

  it('neutralises a formula hidden behind quotes as well', () => {
    expect(cell('=HYPERLINK("http://x.test";"Voir")')).toBe(
      `"'=HYPERLINK(""http://x.test"";""Voir"")"`,
    );
  });

  it('keeps a negative number a number', () => {
    expect(cell(-12.5)).toBe('-12.5');
  });

  it('writes nothing for a missing value', () => {
    expect(cell(null)).toBe('');
    expect(cell(undefined)).toBe('');
  });
});
