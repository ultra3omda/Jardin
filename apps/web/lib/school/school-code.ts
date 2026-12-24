/** The code of a school is a part of its address: `/t/les-jasmins/login`. */
const SCHOOL_CODE = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/;

export const SCHOOL_CODE_LENGTH = { min: 3, max: 63 };

export const isSchoolCode = (text: string): boolean => SCHOOL_CODE.test(text);

/**
 * The code a name suggests: « École du Sacré-Cœur » gives `ecole-du-sacre-coeur`. Nothing for a
 * name in Arabic letters, which an address cannot hold.
 */
export function codeFromName(name: string): string {
  return name
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-/, '')
    .slice(0, SCHOOL_CODE_LENGTH.max)
    .replace(/-$/, '');
}
