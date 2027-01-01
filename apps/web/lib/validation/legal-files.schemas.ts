import {
  compactNumber,
  HIGHEST_WORK_ACCIDENT_RATE,
  isCnssNumber,
  isCnssOperationCode,
  isIdCardNumber,
  isRib,
  LAST_PAY_DAY,
  LEGAL_TEXT_LENGTHS,
  MOST_CHILDREN,
  onlyChanged,
} from '@ecole-saas/shared';
import { z } from 'zod';

import type { EmployeeFileTerms, EmployerTerms } from '@/lib/api/legal-files';
import type { TextsOf } from '@/lib/i18n/texts-of';

/** What only the legal files have to explain. The forms give it to their schema. */
type Problems = TextsOf<'legalFiles.problems'>;

/** A question is answered yes, no, or not yet. */
const ANSWERS = ['', 'yes', 'no'] as const;
type Answer = (typeof ANSWERS)[number];
const answerOf = (value: boolean | null): Answer => (value === null ? '' : value ? 'yes' : 'no');
const readAnswer = (answer: Answer): boolean | null => (answer === '' ? null : answer === 'yes');

/** Longer than any number with the spaces of its groups. */
const LONGEST_NUMBER = 40;

const words = (longest: number) => z.string().trim().max(longest);
const numberThat = (isOne: (text: string) => boolean, message: string) =>
  z
    .string()
    .max(LONGEST_NUMBER)
    .refine((typed) => typed.trim() === '' || isOne(compactNumber(typed)), message);
const children = z.number().int().min(0).max(MOST_CHILDREN);

/** A field that is left empty says nothing: it is `null` for the API. */
const textOrNone = (typed: string): string | null => typed || null;
const numberOrNone = (typed: string): string | null => compactNumber(typed) || null;

// ─── Employees ───────────────────────────────────────────────────────────────
export const employeeFileSchema = (t: Problems, today: string) =>
  z.object({
    idCardNumber: numberThat(isIdCardNumber, t('idCardNumber')),
    cnssNumber: numberThat(isCnssNumber, t('cnssNumber')),
    insuredName: words(LEGAL_TEXT_LENGTHS.insuredName),
    birthDate: z.string().refine((day) => day < today, t('birthDate')),
    address: words(LEGAL_TEXT_LENGTHS.address),
    hireDate: z.string(),
    jobTitle: words(LEGAL_TEXT_LENGTHS.jobTitle),
    category: words(LEGAL_TEXT_LENGTHS.category),
    isHeadOfFamily: z.enum(['yes', 'no']),
    dependentChildren: children,
    studentChildren: children,
    disabledChildren: children,
    familyProofsOn: z.string(),
    taxRegime: z.enum(['SCALE', 'FLAT_15']),
    paymentMode: z.enum(['', 'TRANSFER', 'CHECK', 'CASH']),
    rib: numberThat(isRib, t('rib')),
  });
export type EmployeeFileValues = z.infer<ReturnType<typeof employeeFileSchema>>;

export const employeeFileValues = (file: EmployeeFileTerms): EmployeeFileValues => ({
  idCardNumber: file.idCardNumber ?? '',
  cnssNumber: file.cnssNumber ?? '',
  insuredName: file.insuredName ?? '',
  birthDate: file.birthDate ?? '',
  address: file.address ?? '',
  hireDate: file.hireDate ?? '',
  jobTitle: file.jobTitle ?? '',
  category: file.category ?? '',
  isHeadOfFamily: file.isHeadOfFamily ? 'yes' : 'no',
  dependentChildren: file.dependentChildren,
  studentChildren: file.studentChildren,
  disabledChildren: file.disabledChildren,
  familyProofsOn: file.familyProofsOn ?? '',
  taxRegime: file.taxRegime,
  paymentMode: file.paymentMode ?? '',
  rib: file.rib ?? '',
});

/** The fields that were changed, as the API takes them. */
export function employeeFileChanges(
  values: EmployeeFileValues,
  changed: readonly PropertyKey[],
): Partial<EmployeeFileTerms> {
  const terms: EmployeeFileTerms = {
    ...values,
    idCardNumber: numberOrNone(values.idCardNumber),
    cnssNumber: numberOrNone(values.cnssNumber),
    insuredName: textOrNone(values.insuredName),
    birthDate: textOrNone(values.birthDate),
    address: textOrNone(values.address),
    hireDate: textOrNone(values.hireDate),
    jobTitle: textOrNone(values.jobTitle),
    category: textOrNone(values.category),
    isHeadOfFamily: values.isHeadOfFamily === 'yes',
    familyProofsOn: textOrNone(values.familyProofsOn),
    paymentMode: values.paymentMode || null,
    rib: numberOrNone(values.rib),
  };
  return onlyChanged(terms, changed);
}

// ─── The school ──────────────────────────────────────────────────────────────
/** A rate is typed in percent and kept in ten-thousandths: 0.5 % is 50. */
const PER_PERCENT = 100;
const SLIP_OF_THE_COMPUTER = 1e-6;
const isWholeOnceKept = (percent: number): boolean =>
  Math.abs(percent * PER_PERCENT - Math.round(percent * PER_PERCENT)) < SLIP_OF_THE_COMPUTER;

export const employerSchema = (t: Problems) =>
  z.object({
    legalName: words(LEGAL_TEXT_LENGTHS.legalName),
    legalRepresentative: words(LEGAL_TEXT_LENGTHS.legalRepresentative),
    cnssNumber: numberThat(isCnssNumber, t('cnssNumber')),
    cnssOperationCode: numberThat(isCnssOperationCode, t('cnssOperationCode')),
    workAccidentPercent: z
      .number()
      .min(0)
      .max(HIGHEST_WORK_ACCIDENT_RATE / PER_PERCENT)
      .refine(isWholeOnceKept, t('twoDecimals'))
      .nullable(),
    weeklyHours: z.enum(['', '40', '48']),
    sectorAgreement: words(LEGAL_TEXT_LENGTHS.sectorAgreement),
    owesTrainingTax: z.enum(ANSWERS),
    owesHousingFund: z.enum(ANSWERS),
    payDay: z.number().int().min(1).max(LAST_PAY_DAY).nullable(),
  });
export type EmployerValues = z.infer<ReturnType<typeof employerSchema>>;

export const employerValues = (employer: EmployerTerms): EmployerValues => ({
  legalName: employer.legalName ?? '',
  legalRepresentative: employer.legalRepresentative ?? '',
  cnssNumber: employer.cnssNumber ?? '',
  cnssOperationCode: employer.cnssOperationCode ?? '',
  workAccidentPercent:
    employer.workAccidentRate === null ? null : employer.workAccidentRate / PER_PERCENT,
  weeklyHours: String(employer.weeklyHours ?? '') as EmployerValues['weeklyHours'],
  sectorAgreement: employer.sectorAgreement ?? '',
  owesTrainingTax: answerOf(employer.owesTrainingTax),
  owesHousingFund: answerOf(employer.owesHousingFund),
  payDay: employer.payDay,
});

export function employerChanges(
  { workAccidentPercent, ...values }: EmployerValues,
  changed: readonly PropertyKey[],
): Partial<EmployerTerms> {
  const terms: EmployerTerms = {
    ...values,
    legalName: textOrNone(values.legalName),
    legalRepresentative: textOrNone(values.legalRepresentative),
    cnssNumber: numberOrNone(values.cnssNumber),
    cnssOperationCode: numberOrNone(values.cnssOperationCode),
    workAccidentRate:
      workAccidentPercent === null ? null : Math.round(workAccidentPercent * PER_PERCENT),
    weeklyHours: values.weeklyHours === '' ? null : Number(values.weeklyHours),
    sectorAgreement: textOrNone(values.sectorAgreement),
    owesTrainingTax: readAnswer(values.owesTrainingTax),
    owesHousingFund: readAnswer(values.owesHousingFund),
  };
  const named = changed.map((field) =>
    field === 'workAccidentPercent' ? 'workAccidentRate' : field,
  );
  return onlyChanged(terms, named);
}
