/** Arabic-Indic (٠-٩) and Persian (۰-۹) digits, as typed on Arabic keyboards. */
const ARABIC_DIGIT = /[\u0660-\u0669\u06f0-\u06f9]/g;
/** Comma, Arabic decimal separator (٫) and Arabic comma (،). */
const DECIMAL_COMMA = /[,\u066b\u060c]/g;
const DECIMAL_NUMBER = /^-?(?:\d+\.?\d*|\.\d+)$/;

/**
 * The number somebody typed, with a comma or a point, in the digits of any keyboard: `null`
 * when nothing is typed, `NaN` when it does not read as a number, never a guess.
 */
export function readNumber(typed: string): number | null {
  const text = typed
    // Both ranges hold the ten digits in order, on codes ending in 0-9.
    .replace(ARABIC_DIGIT, (digit) => String(digit.charCodeAt(0) & 0xf))
    .replace(DECIMAL_COMMA, '.')
    .replace(/\s/g, '');
  if (text === '') return null;
  return DECIMAL_NUMBER.test(text) ? Number(text) : NaN;
}
