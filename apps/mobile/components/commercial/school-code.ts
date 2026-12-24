/** The code of a school is a part of its address, and is typed in the app: `les-jasmins`. */
export const SCHOOL_CODE_LENGTH = { min: 3, max: 63 };

const SCHOOL_CODE = /^[a-z0-9][a-z0-9-]*[a-z0-9]$/;

export const isSchoolCode = (text: string): boolean =>
  text.length >= SCHOOL_CODE_LENGTH.min &&
  text.length <= SCHOOL_CODE_LENGTH.max &&
  SCHOOL_CODE.test(text);

/**
 * The code a name suggests, as on the website: « École du Sacré-Cœur » gives
 * `ecole-du-sacre-coeur`. Nothing for a name in Arabic letters, which an address cannot hold.
 */
export function codeFromName(name: string): string {
  return name
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-/, '')
    .slice(0, SCHOOL_CODE_LENGTH.max)
    .replace(/-$/, '');
}
