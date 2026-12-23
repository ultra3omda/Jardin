import { parseDecimal, sanitizeDecimal } from '@klasso/ui-mobile';

describe('sanitizeDecimal, applied while a number is typed', () => {
  it.each([
    ['1,5', '1.5'],
    ['1.5', '1.5'],
    ['150,500', '150.500'],
    ['1 500,250', '1500.250'],
    // A second separator is a slip of the finger, not a thousands mark.
    ['1,2,3', '1.23'],
    // The number is still being typed.
    ['1,', '1.'],
    [',5', '.5'],
    ['', ''],
    ['12abc', '12'],
    // Arabic keyboards: ١٢٫٥ and ۱۲،۵
    ['\u0661\u0662\u066b\u0665', '12.5'],
    ['\u06f1\u06f2\u060c\u06f5', '12.5'],
  ])('turns %j into %j', (typed, expected) => {
    expect(sanitizeDecimal(typed)).toBe(expected);
  });
});

describe('parseDecimal', () => {
  it.each([
    ['1,5', 1.5],
    ['12.75', 12.75],
    ['1 500,250', 1500.25],
    [' 7 ', 7],
    ['12,', 12],
    [',5', 0.5],
    ['0', 0],
    ['\u0661\u0662\u066b\u0665', 12.5],
  ])('reads %j as %d', (text, expected) => {
    expect(parseDecimal(text)).toBe(expected);
  });

  it.each(['', '  ', ',', 'abc', '12abc', '1,2,3', '-1', '1e3', 'NaN'])(
    'refuses %j rather than guessing',
    (text) => {
      expect(parseDecimal(text)).toBeNull();
    },
  );
});
