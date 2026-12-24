/**
 * Numbers typed by people. A French or Arabic keyboard offers a comma as its
 * decimal key: dropping it turns a mark of 1,5 into 15.
 */

/** Arabic-Indic (٠-٩) and Persian (۰-۹) digits, as typed on Arabic keyboards. */
const ARABIC_DIGIT = /[\u0660-\u0669\u06f0-\u06f9]/g;

/** Comma, Arabic decimal separator (٫) and Arabic comma (،). */
const DECIMAL_COMMA = /[,\u066b\u060c]/g;

const DECIMAL_NUMBER = /^(?:\d+\.?\d*|\.\d+)$/;

/** Same number with ASCII digits and decimal points; anything else is left as typed. */
function normalize(text: string): string {
  return (
    text
      // Both ranges hold the ten digits in order, on codes ending in 0-9.
      .replace(ARABIC_DIGIT, (digit) => String(digit.charCodeAt(0) & 0xf))
      .replace(DECIMAL_COMMA, '.')
  );
}

/**
 * Cleans a decimal field while it is being typed: '1,5' becomes '1.5'. Keeps a
 * trailing separator so that typing can go on, and only the first separator.
 */
export function sanitizeDecimal(text: string): string {
  const [integer = '', ...decimals] = normalize(text)
    .replace(/[^\d.]/g, '')
    .split('.');
  return decimals.length > 0 ? `${integer}.${decimals.join('')}` : integer;
}

/** The number typed, or null when the text is not a positive decimal number. */
export function parseDecimal(text: string): number | null {
  const number = normalize(text).replace(/\s/g, '');
  return DECIMAL_NUMBER.test(number) ? Number(number) : null;
}
