/**
 * The folder that `tools/educakids-export` writes, filled with invented rows: a real
 * export holds children's names, and never belongs in a test.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { EXPORT_FILES } from '../../src/imports/educakids/export-files';

export interface Group {
  id: string;
  level: string;
  name: string;
}

export const ESSAIS: Group = { id: '710', level: 'Jardin 3 ans', name: 'Les Essais' };
export const PROTOS: Group = { id: '711', level: 'Jardin 4 ans', name: 'Les Protos' };

export interface PupilRow {
  id: string | null;
  /** The family name first. */
  name: string;
  group?: Group;
  birthDate?: string;
  phone?: string;
  sex?: string;
}

export interface TeacherRow {
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string | number;
  cin?: string | number;
}

export interface CashRow {
  /** The first name first. */
  name: string;
  amount: string | number;
  day: string;
  month?: string;
  group?: Group;
}

export interface ChequeRow extends CashRow {
  /** When the school received it. `day` is the one written on the cheque. */
  receivedOn: string;
  number?: string;
  bank?: string;
}

export interface ExportRows {
  pupils: PupilRow[];
  teachers: TeacherRow[];
  cash: CashRow[];
  cheques: ChequeRow[];
}

export const FEE = 'Fraisessai';

/** Writes the four files, and the counts that go with them. */
export async function writeExport(
  dir: string,
  { pupils, teachers, cash, cheques }: ExportRows,
  extractedAt = '2026-12-22T18:30:00+01:00',
): Promise<void> {
  const files = {
    [EXPORT_FILES.pupils]: pupils.map(toPupilRecord),
    [EXPORT_FILES.teachers]: teachers.map(toTeacherRecord),
    [EXPORT_FILES.cash]: [CASH_TITLES, ...cash.map(toCashRecord)],
    [EXPORT_FILES.cheques]: [CHEQUE_TITLES, ...cheques.map(toChequeRecord)],
  };
  const groups = [...new Set(pupils.map(({ group = ESSAIS }) => group.id))];
  const manifest = {
    extractedAt,
    groups: groups.map((id) => ({
      id,
      pupils: pupils.filter(({ group = ESSAIS }) => group.id === id).length,
    })),
    rows: Object.fromEntries(Object.entries(files).map(([file, rows]) => [file, rows.length])),
  };
  await mkdir(dir, { recursive: true });
  await Promise.all(
    Object.entries({ ...files, [EXPORT_FILES.manifest]: manifest }).map(([file, content]) =>
      writeFile(join(dir, file), JSON.stringify(content)),
    ),
  );
}

function toPupilRecord({ id, name, group = ESSAIS, birthDate, phone, sex }: PupilRow) {
  return {
    class_id: group.id,
    class_label: `${group.level}: ${group.name}`,
    student_id: id,
    name,
    admission_number: '',
    code: '',
    birth_date: birthDate ?? '2021-03-04Z',
    phone: phone ?? '',
    sex: sex ?? 'M',
  };
}

function toTeacherRecord({ firstName, lastName, email, phone, cin }: TeacherRow) {
  return {
    Prénom: firstName,
    Nom: lastName,
    Diplome: '',
    'Domaine de spécialisation': '',
    'Date de naissance': '01/02/1990',
    Email: email ?? '',
    'Numéro de téléphone': phone ?? '',
    CIN: cin ?? '',
  };
}

/** EducaKids gives its spreadsheets no column names: the titles are a row like the others. */
const CASH_TITLES = {
  'Espece null   null': 'Nom et prénom',
  col1: 'Niveau',
  col2: 'Classe',
  col3: 'Montant',
  col4: 'Frais',
  col5: 'Mois',
  col6: 'Réglement',
  col7: 'Date',
};
const CHEQUE_TITLES = {
  col0: 'Nom et prénom',
  col1: 'Niveau',
  col2: 'Classe',
  col3: 'Montant',
  col4: 'Frais',
  col5: 'Mois',
  col6: 'Banque',
  col7: 'N°',
  col8: 'Date',
  col9: 'Réglement',
  col10: 'Date',
};

function toCashRecord({ name, amount, day, month = 'October', group = ESSAIS }: CashRow) {
  return {
    'Espece null   null': name,
    col1: group.level,
    col2: group.name,
    col3: amount,
    col4: FEE,
    col5: month,
    col6: 'Espèce',
    col7: day,
  };
}

function toChequeRecord({ name, day, receivedOn, number, bank, ...payment }: ChequeRow) {
  const { col1, col2, col3, col4, col5 } = toCashRecord({ name, day, ...payment });
  return {
    ...{ col0: name, col1, col2, col3, col4, col5 },
    col6: bank ?? '',
    col7: number ?? '',
    col8: day,
    col9: 'Chèque',
    col10: receivedOn,
  };
}
