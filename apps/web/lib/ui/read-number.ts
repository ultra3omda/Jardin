/** Arabic-Indic (٠-٩) and Persian (۰-۹) digits, as typed on Arabic keyboards. */
const ARABIC_DIGIT = /[\u0660-\u0669\u06f0-\u06f9]/g;
/** Comma, Arabic decimal separator (٫) and Arabic comma (،). */
const DECIMAL_COMMA = /[,\u066b\u060c]/g;
const DECIMAL_NUMBER = /^-?(?:\d+\.?\d*|\.\d+)$/;

/**
 * The number somebody typed, with a comma or a point, in the digits of any keyboard: `null`
 * when nothing is typed, `NaN` when it does not read as a number, never a guess.
 *
 * `thousands` are the signs that set them apart, besides a space. Left out, there are none: in a
 * mark or a quantity, a comma and a point always announce the decimals.
 */
export function readNumber(typed: string, thousands = ''): number | null {
  const figures = typed
    // Both ranges hold the ten digits in order, on codes ending in 0-9.
    .replace(ARABIC_DIGIT, (digit) => String(digit.charCodeAt(0) & 0xf))
    .replace(/\s/g, '');
  const text = (thousands ? joinThousands(figures, thousands) : figures).replace(
    DECIMAL_COMMA,
    '.',
  );
  if (text === '') return null;
  return DECIMAL_NUMBER.test(text) ? Number(text) : NaN;
}

/** « 1,450.5 » without its comma: three digits stand after each one, and no zero before them. */
function joinThousands(figures: string, signs: string): string {
  const inThrees = new RegExp(`^-?[1-9]\\d{0,2}(?:[${signs}]\\d{3})+(?![\\d${signs}])`);
  return figures.replace(inThrees, (whole) => whole.replace(/[^\d-]/g, ''));
}
