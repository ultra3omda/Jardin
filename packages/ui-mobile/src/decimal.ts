/**
 * Numbers typed by people. A French or Arabic keyboard offers a comma as its
 * decimal key: dropping it turns a mark of 1,5 into 15.
 */

/** Arabic-Indic (٠-٩) and Persian (۰-۹) digits, as typed on Arabic keyboards. */
const ARABIC_DIGIT = /[\u0660-\u0669\u06f0-\u06f9]/g;

/** Comma, Arabic decimal separator (٫) and Arabic comma (،). */
const DECIMAL_COMMA = /[,\u066b\u060c]/g;

const DECIMAL_NUMBER = /^(?:\d+\.?\d*|\.\d+)$/;

/** The same text, its digits from 0 to 9 whatever the keyboard. */
export function plainDigits(text: string): string {
  // Both ranges hold the ten digits in order, on codes ending in 0-9.
  return text.replace(ARABIC_DIGIT, (digit) => String(digit.charCodeAt(0) & 0xf));
}

/**
 * Cleans a decimal field while it is being typed: '1,5' becomes '1.5'. Keeps a
 * trailing separator so that typing can go on, and only the first separator.
 */
export function sanitizeDecimal(text: string): string {
  const [integer = '', ...decimals] = plainDigits(text)
    .replace(DECIMAL_COMMA, '.')
    .replace(/[^\d.]/g, '')
    .split('.');
  return decimals.length > 0 ? `${integer}.${decimals.join('')}` : integer;
}

/**
 * The number typed, or null when the text is not a positive decimal number.
 *
 * `thousands` is the sign that sets them apart, besides a space. Left out, there is none: in a mark
 * or a quantity, a comma and a point always announce the decimals.
 */
export function parseDecimal(text: string, thousands = ''): number | null {
  const figures = plainDigits(text).replace(/\s/g, '');
  const whole = thousands ? joinThousands(figures, thousands) : figures;
  const number = whole.replace(DECIMAL_COMMA, '.');
  return DECIMAL_NUMBER.test(number) ? Number(number) : null;
}

/** '1,450.5' without its comma: three digits stand after each one, and no zero before them. */
function joinThousands(figures: string, sign: string): string {
  const inThrees = new RegExp(`^[1-9]\\d{0,2}(?:[${sign}]\\d{3})+(?![\\d${sign}])`);
  return figures.replace(inThrees, (whole) => whole.replace(/\D/g, ''));
}
