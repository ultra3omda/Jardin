import { z } from 'zod';

import { foldName } from '../classes/class-lookup';
import { parseDay } from '../students/import/import-row';
import { everyWordFor, type ImportTexts } from './texts';

const CLOCK = /^(\d{1,2})\s*[:h]\s*(\d{2})?(?::\d{2})?$/i;
const SCHOOL_YEAR = /^(\d{4})\s*[-/]\s*(\d{4})$/;
const TWO_LETTERS = /^[a-z]{2}$/i;
const LAST_HOUR = 23;
const LAST_MINUTE = 59;
/** The year of the dates given as examples. */
const EXAMPLE_YEAR = 2026;

const YES_OR_NO: [boolean, string[]][] = [
  [true, ['oui', 'o', 'vrai', 'yes', 'y', 'true', '1', 'x', 'actif', 'sí', 's', 'نعم']],
  [false, ['non', 'n', 'faux', 'no', 'false', '0', 'inactif', 'لا']],
];

const amongWords = <T>(meanings: readonly (readonly [T, readonly string[]])[]) => {
  const byWord = new Map(
    meanings.flatMap(([value, spoken]) => spoken.map((word) => [foldName(word), value] as const)),
  );
  return (text: string): T | null => byWord.get(foldName(text)) ?? null;
};

/**
 * How the cells of a file are read, and what is wrong with one in the language of whoever
 * reads. A blank cell never gets here: it says nothing, like a column the file does not have,
 * and what the school wrote stays as it is.
 */
export class CellReader {
  constructor(readonly texts: ImportTexts) {}

  words(max: number) {
    return this.text().max(max, this.texts.cell.tooLong(max));
  }

  /**
   * One of a few values, by what it is called in any language or by another usual word. Its
   * code is one of them: the older models ask for codes.
   */
  oneOf<Code extends string>(
    wordsOf: (texts: ImportTexts) => Record<Code, string>,
    alsoCalled: Partial<Record<Code, readonly string[]>> = {},
  ) {
    const words = wordsOf(this.texts);
    const expected = this.texts.either(Object.values(words));
    const meanings = (Object.keys(words) as Code[]).map(
      (code) =>
        [code, [code, ...everyWordFor(wordsOf, code), ...(alsoCalled[code] ?? [])]] as const,
    );
    return this.cell(amongWords(meanings), (text) => this.texts.cell.unknown(text, expected));
  }

  yesOrNo() {
    return this.cell(amongWords(YES_OR_NO), () => this.texts.cell.yesOrNo);
  }

  wholeNumber(min: number, max: number) {
    return this.number(min, max, Number.isInteger);
  }

  decimalNumber(min: number, max: number) {
    return this.number(min, max, Number.isFinite);
  }

  /** `07:30`, however it is typed. */
  clock() {
    return this.cell((text) => {
      const [, hour, minute = '00'] = CLOCK.exec(text) ?? [];
      if (!hour || Number(hour) > LAST_HOUR || Number(minute) > LAST_MINUTE) return null;
      return `${hour.padStart(2, '0')}:${minute}`;
    }, this.texts.cell.notATime);
  }

  day() {
    return this.cell(parseDay, (text) => this.texts.cell.notADay(text, EXAMPLE_YEAR));
  }

  schoolYear() {
    return this.cell((text) => {
      const [, first, second] = SCHOOL_YEAR.exec(text) ?? [];
      return Number(second) === Number(first) + 1 ? `${first}-${second}` : null;
    }, this.texts.cell.notASchoolYear);
  }

  emailAddress() {
    return this.cell((text) => {
      const address = text.toLowerCase();
      return z.string().email().safeParse(address).success ? address : null;
    }, this.texts.cell.notAnEmail);
  }

  /** The code of a country or of a language. */
  twoLetters(example: string) {
    return this.cell(
      (text) => (TWO_LETTERS.test(text) ? text : null),
      () => this.texts.cell.twoLetters(example),
    );
  }

  /** A cell read by `read`, which gives nothing for what it does not recognise. */
  cell<T>(read: (text: string) => T | null, explain: (text: string) => string) {
    return this.text().transform((text, context) => {
      const value = read(text);
      if (value !== null) return value;
      // Fatal: nothing more is asked of a cell that is not read.
      context.addIssue({ code: z.ZodIssueCode.custom, message: explain(text), fatal: true });
      return z.NEVER;
    });
  }

  private text() {
    return z.string({ required_error: this.texts.cell.toFill });
  }

  private number(min: number, max: number, isAllowed: (value: number) => boolean) {
    return this.cell(
      (text) => {
        const value = Number(text.replace(',', '.'));
        return isAllowed(value) && value >= min && value <= max ? value : null;
      },
      () => this.texts.cell.number(min, max),
    );
  }
}
