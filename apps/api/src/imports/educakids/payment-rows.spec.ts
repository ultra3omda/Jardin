import { describe, expect, it } from 'vitest';

import type { Cell } from './cells';
import { type PaymentMethod, readPaymentRows } from './payment-rows';

const TODAY = '2026-03-15';
const CASH_NAME = 'Espece null   null';

const cashHeader: Record<string, Cell> = {
  [CASH_NAME]: 'Nom',
  col1: 'Niveau',
  col2: 'Classe',
  col3: 'Montant',
  col4: 'Frais',
  col5: 'Mois',
  col6: 'Réglement',
  col7: 'Date',
};

function cash(cells: Partial<Record<string, Cell>> = {}): Record<string, Cell> {
  return {
    [CASH_NAME]: 'Sami Testfam',
    col1: 'Jardin 3ans',
    col2: 'Les Essais',
    col3: '150.0',
    col4: 'Scolarité',
    col5: 'February',
    col6: 'Espece',
    col7: '2026-02-11Z',
    ...cells,
  };
}

function cheque(cells: Partial<Record<string, Cell>> = {}): Record<string, Cell> {
  return {
    col0: 'Sami Testfam',
    col1: 'Jardin 3ans',
    col2: 'Les Essais',
    col3: '150.0',
    col4: 'Scolarité',
    col5: 'February',
    col6: 'Banque Essai',
    col7: 1234567,
    col8: '2026-05-01Z',
    col9: 'Cheque',
    col10: '2026-02-11Z',
    ...cells,
  };
}

function read(method: PaymentMethod, ...rows: Record<string, Cell>[]) {
  return readPaymentRows(method, rows, TODAY);
}

describe('readPaymentRows', () => {
  it('names a payment by its file and its line in the spreadsheet', () => {
    const file = read('cash', cashHeader, cash(), cash({ [CASH_NAME]: 'Lina Autrefam' }));

    expect(file.rows.map(({ ref }) => ref)).toEqual(['cash#3', 'cash#4']);
    expect(file.rows[0]).toEqual({
      ref: 'cash#3',
      method: 'cash',
      name: 'Sami Testfam',
      level: 'Jardin 3ans',
      className: 'Les Essais',
      fee: 'Scolarité',
      month: 'February',
      millimes: 150_000,
      day: '2026-02-11',
      paidOn: '2026-02-11',
      dueOn: '2026-02-11',
      chequeNumber: null,
      bank: null,
    });
    expect(file.unreadable).toEqual([]);
  });

  it('keeps the day a cheque was handed over apart from the day written on it', () => {
    const [row] = read('cheque', cheque()).rows;

    expect(row).toMatchObject({
      paidOn: '2026-02-11',
      dueOn: '2026-05-01',
      day: '2026-05-01',
      chequeNumber: '1234567',
      bank: 'Banque Essai',
    });
  });

  it('falls back on the only day a cheque has', () => {
    expect(read('cheque', cheque({ col10: '' })).rows[0]).toMatchObject({
      paidOn: '2026-05-01',
      dueOn: '2026-05-01',
    });
    expect(read('cheque', cheque({ col8: '' })).rows[0]).toMatchObject({
      paidOn: '2026-02-11',
      dueOn: '2026-02-11',
      day: '2026-02-11',
    });
  });

  it('does not lose the first payment of a file without titles', () => {
    expect(read('cash', cash()).rows).toHaveLength(1);
    expect(read('cash', cash({ col3: '1,250', col7: '' })).unreadable).toHaveLength(1);
  });

  it('says why a payment cannot be recorded, without quoting it', () => {
    const file = read(
      'cash',
      cashHeader,
      cash({ col3: '1,250' }),
      cash({ col7: null }),
      cash({ col7: '2026-03-16' }),
      cash({ col3: '', col7: '' }),
    );

    expect(file.rows).toEqual([]);
    expect(file.unreadable).toEqual([
      { ref: 'cash#3', reason: 'montant illisible' },
      { ref: 'cash#4', reason: 'date illisible' },
      { ref: 'cash#5', reason: 'date à venir' },
      { ref: 'cash#6', reason: 'montant et date illisibles' },
    ]);
  });

  it('refuses a cheque handed over in the future, not one written for later', () => {
    const file = read('cheque', cheque({ col10: '2026-04-01' }), cheque({ col8: '2026-12-31' }));

    expect(file.unreadable).toEqual([{ ref: 'cheque#2', reason: 'date à venir' }]);
    expect(file.rows.map(({ ref }) => ref)).toEqual(['cheque#3']);
  });

  it('leaves out the total and the empty lines, and gives the total to compare with', () => {
    const blank = Object.fromEntries(Object.keys(cash()).map((column) => [column, '']));
    const file = read(
      'cash',
      cashHeader,
      cash(),
      { ...blank, [CASH_NAME]: 'Total :', col3: '150.0' },
      blank,
    );

    expect(file.rows).toHaveLength(1);
    expect(file.unreadable).toEqual([]);
    expect(file.totals).toEqual([{ ref: 'cash#4', total: 150_000 }]);
  });

  it('does not mistake a family called Total for the total of the file', () => {
    expect(read('cash', cash({ [CASH_NAME]: 'Sami Total' })).rows).toHaveLength(1);
    expect(read('cash', cash({ [CASH_NAME]: 'Total Sami' })).rows).toHaveLength(1);
  });
});
