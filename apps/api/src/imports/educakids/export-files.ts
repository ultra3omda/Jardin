import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { Sex } from '@prisma/client';
import { z } from 'zod';

import { errorKind } from '../../common/logger/error-kind';
import { type Cell, readDay, textOf } from './cells';
import { ImportRefusal } from './import-refusal';

/** What `tools/educakids-export` writes. */
export const EXPORT_FILES = {
  pupils: 'students.json',
  teachers: 'export_ExportteacherFile.json',
  cash: 'export_ExportExcel.json',
  cheques: 'export_ExportExcel2.json',
  manifest: 'manifest.json',
} as const;

export interface ExportedPupil {
  /** Its place in the file, to name a row that has no id. */
  line: number;
  /** The id of the pupil in EducaKids; null when the row does not give one. */
  ekId: string | null;
  groupId: string;
  /** « Niveau: nom ». */
  groupLabel: string;
  /** The family name first, in one text. */
  name: string;
  birthDate: string | null;
  phone: string;
  sex: Sex | null;
}

export interface ExportedTeacher {
  /** `enseignant#3`: the line 3 of the spreadsheet. */
  ref: string;
  firstName: string;
  lastName: string;
  birthDate: string | null;
  email: string;
  phone: string;
  cin: string;
}

export type RawRow = Readonly<Record<string, Cell>>;

const manifestSchema = z.object({
  extractedAt: z.string().datetime({ offset: true }),
  /** Every group EducaKids lists, the empty ones included. */
  groups: z.array(z.object({ id: z.string(), pupils: z.number().int().nonnegative() })),
  /** How many rows each file had when it was written. */
  rows: z.record(z.number().int().nonnegative()),
});

/** What the extractor counted while it was reading EducaKids. */
export type Manifest = z.infer<typeof manifestSchema>;

export interface EducakidsExport {
  /** Null when the export comes from an extractor that did not write any. */
  manifest: Manifest | null;
  pupils: ExportedPupil[];
  teachers: ExportedTeacher[];
  cash: RawRow[];
  cheques: RawRow[];
}

const rowsSchema = z.array(z.record(z.union([z.string(), z.number(), z.boolean(), z.null()])));

const EK_ID = /^\d+$/;
/** The titles of the columns took the first line of the spreadsheet. */
const FIRST_LINE = 2;

export async function readExport(dir: string): Promise<EducakidsExport> {
  const [pupils, teachers, cash, cheques] = await Promise.all(
    [EXPORT_FILES.pupils, EXPORT_FILES.teachers, EXPORT_FILES.cash, EXPORT_FILES.cheques].map(
      (file) => readRows(dir, file),
    ),
  );
  return {
    manifest: await readManifest(dir),
    pupils: (pupils ?? []).map(toPupil),
    teachers: (teachers ?? []).map(toTeacher),
    cash: cash ?? [],
    cheques: cheques ?? [],
  };
}

async function readRows(dir: string, file: string): Promise<RawRow[]> {
  const content = await readJson(dir, file);
  if (content === undefined) {
    throw new ImportRefusal(`Il manque ${file} dans l'export : relancez l'extraction.`);
  }
  return parse(rowsSchema, content, file);
}

async function readManifest(dir: string): Promise<Manifest | null> {
  const content = await readJson(dir, EXPORT_FILES.manifest);
  return content === undefined ? null : parse(manifestSchema, content, EXPORT_FILES.manifest);
}

/** Undefined when there is no such file. What JSON says of a bad file quotes it: not repeated. */
async function readJson(dir: string, file: string): Promise<unknown> {
  try {
    return JSON.parse(await readFile(join(dir, file), 'utf8'));
  } catch (error) {
    if (errorKind(error).endsWith('ENOENT')) return undefined;
    throw unreadable(file);
  }
}

function parse<T>(schema: z.ZodType<T>, content: unknown, file: string): T {
  const read = schema.safeParse(content);
  if (read.success) return read.data;
  throw unreadable(file);
}

function unreadable(file: string): ImportRefusal {
  return new ImportRefusal(`${file} est illisible : relancez l'extraction.`);
}

function toPupil(row: RawRow, index: number): ExportedPupil {
  const id = textOf(row.student_id);
  const sex = textOf(row.sex);
  return {
    line: index + 1,
    ekId: EK_ID.test(id) ? id : null,
    groupId: textOf(row.class_id),
    groupLabel: textOf(row.class_label),
    name: textOf(row.name),
    birthDate: readDay(row.birth_date),
    phone: textOf(row.phone),
    sex: sex === Sex.M || sex === Sex.F ? sex : null,
  };
}

function toTeacher(row: RawRow, index: number): ExportedTeacher {
  return {
    ref: `enseignant#${index + FIRST_LINE}`,
    firstName: textOf(row['Prénom']),
    lastName: textOf(row['Nom']),
    birthDate: readDay(row['Date de naissance']),
    email: textOf(row['Email']),
    phone: textOf(row['Numéro de téléphone']),
    cin: textOf(row['CIN']),
  };
}
