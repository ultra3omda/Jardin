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

describe('parseDecimal, told what sets the thousands apart', () => {
  it.each([
    ['1,450', ',', 1450],
    ['1,450.500', ',', 1450.5],
    ['1.450,500', '.', 1450.5],
    ['12,345,678.9', ',', 12345678.9],
    // Without three digits after it, or with none that counts before it, it announces the decimals.
    ['1,45', ',', 1.45],
    ['1,4505', ',', 1.4505],
    ['0,500', ',', 0.5],
    ['1450.750', '.', 1450.75],
    [',250', ',', 0.25],
  ])('reads %j, where %j does, as %d', (text, thousands, expected) => {
    expect(parseDecimal(text, thousands)).toBe(expected);
  });

  it.each([
    ['1,45,000', ','],
    ['1,450,50', ','],
    ['1,450.500', '.'],
  ])('refuses %j, where %j does, rather than guessing', (text, thousands) => {
    expect(parseDecimal(text, thousands)).toBeNull();
  });
});
