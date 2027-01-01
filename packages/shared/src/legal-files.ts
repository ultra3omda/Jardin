/** What the law asks of an employer and of its employees: how it is written, and what is missing. */

/** Arabic-Indic (٠-٩) and Persian (۰-۹) digits, as typed on Arabic keyboards. */
const ARABIC_DIGIT = /[\u0660-\u0669\u06f0-\u06f9]/g;
/** What people put between the groups of a number, and the marks that Arabic text carries along. */
const BETWEEN = /[\s.\-/_\u00a0\u200e\u200f\u202a-\u202e\u2066-\u2069]/g;

/** A number as it is kept: « 12 345-678 » is 12345678. */
export function compactNumber(typed: string): string {
  return typed
    .replace(ARABIC_DIGIT, (digit) => String(digit.charCodeAt(0) % 16))
    .replace(BETWEEN, '')
    .toUpperCase();
}

/** An identity card has eight digits; the card of a foreign resident and a passport do not. */
const ID_CARD_NUMBER = /^[A-Z0-9]{5,20}$/;
/** Eight digits, and the two of the key when they are known. */
const CNSS_NUMBER = /^\d{8}(\d{2})?$/;
const CNSS_OPERATION_CODE = /^\d{1,4}$/;
const RIB = /^\d{20}$/;
/** The two last digits of an account are its key: the whole number divides by 97. */
const RIB_DIVISOR = 97;

export const isIdCardNumber = (text: string): boolean => ID_CARD_NUMBER.test(text);
export const isCnssNumber = (text: string): boolean => CNSS_NUMBER.test(text);
export const isCnssOperationCode = (text: string): boolean => CNSS_OPERATION_CODE.test(text);

/** An account number of a Tunisian bank. One wrong digit is always seen. */
export function isRib(text: string): boolean {
  if (!RIB.test(text)) return false;
  return [...text].reduce((rest, digit) => (rest * 10 + Number(digit)) % RIB_DIVISOR, 0) === 0;
}

export const MOST_CHILDREN = 20;
/** In ten-thousandths. Far above the highest known rate: it only keeps a slip of the finger out. */
export const HIGHEST_WORK_ACCIDENT_RATE = 1_000;
export const LAST_PAY_DAY = 31;

export const LEGAL_TEXT_LENGTHS = {
  insuredName: 120,
  address: 200,
  jobTitle: 120,
  category: 80,
  legalName: 160,
  legalRepresentative: 120,
  sectorAgreement: 200,
} as const;

/** What a payslip and the declarations say of everybody. */
const ASKED_OF_EVERYBODY = [
  'idCardNumber',
  'cnssNumber',
  'hireDate',
  'jobTitle',
  'category',
  'paymentMode',
] as const;
/** What they say of the school. */
const ASKED_OF_THE_EMPLOYER = [
  'legalName',
  'address',
  'cnssNumber',
  'workAccidentRate',
  'weeklyHours',
  'owesTrainingTax',
  'owesHousingFund',
] as const;

export type EmployeeFileNeed = (typeof ASKED_OF_EVERYBODY)[number] | 'rib';
export type EmployerNeed = (typeof ASKED_OF_THE_EMPLOYER)[number];

const isEmpty = (value: unknown): boolean => value === null || value === undefined || value === '';

/** What is left to fill in, in the order of the form. An account is only asked for a transfer. */
export function missingFromEmployeeFile(
  file: Readonly<Partial<Record<EmployeeFileNeed, unknown>>>,
): EmployeeFileNeed[] {
  const asked: EmployeeFileNeed[] = [...ASKED_OF_EVERYBODY];
  if (file.paymentMode === 'TRANSFER') asked.push('rib');
  return asked.filter((need) => isEmpty(file[need]));
}

/** « No » is an answer: a school that owes no training tax has said so. */
export function missingFromEmployer(
  employer: Readonly<Partial<Record<EmployerNeed, unknown>>>,
): EmployerNeed[] {
  return ASKED_OF_THE_EMPLOYER.filter((need) => isEmpty(employer[need]));
}
