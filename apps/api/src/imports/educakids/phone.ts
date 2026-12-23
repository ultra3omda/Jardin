/** Between two numbers of one cell. Spaces, dots and dashes are also found inside a number. */
const SEPARATORS = /[/,;|+]|\bou\b|\bet\b/i;
const COUNTRY_CODE = /^(?:00216|216)(?=(?:\d{8})+$)/;
const LOCAL_NUMBERS = /^(?:\d{8})+$/;
const FIRST_DIGIT = /^[2-9]/;
/** Excel writes a number typed as a number with a decimal part. */
const DECIMAL_PART = /\.0+\s*$/;

/** This many times the same digit: typed to get past a required field. */
const FILLER_REPEATS = 7;
const DIGITS_IN_A_ROW = ['0123456789', '9876543210'];

/**
 * The first number of a cell that can ring in Tunisia, as eight digits; null when
 * there is none. A family is recognised by its number: two spellings of one number
 * must give one parent, and a filler typed for everybody must bring nobody together.
 */
export function tunisianPhone(raw: string | null | undefined): string | null {
  const numbers = (raw ?? '').replace(DECIMAL_PART, '').split(SEPARATORS).flatMap(localNumbers);
  return numbers.find((number) => FIRST_DIGIT.test(number) && !isFiller(number)) ?? null;
}

/** The way the screens show it, which leaves no doubt about the code of the country. */
export function internationalPhone(local: string): string {
  return `+216 ${local.slice(0, 2)} ${local.slice(2, 5)} ${local.slice(5)}`;
}

function localNumbers(text: string): string[] {
  const digits = text.replace(/\D/g, '').replace(COUNTRY_CODE, '');
  return LOCAL_NUMBERS.test(digits) ? (digits.match(/\d{8}/g) ?? []) : [];
}

/** « 00000000 », « 12345678 »: typed to get past a required field, it names nobody. */
export function isFiller(number: string): boolean {
  const isRepeated = [...number].some((digit) => number.split(digit).length - 1 >= FILLER_REPEATS);
  return isRepeated || DIGITS_IN_A_ROW.some((row) => row.includes(number));
}
