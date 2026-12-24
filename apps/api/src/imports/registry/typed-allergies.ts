import { saysNothing } from '../../canteen/allergens';
import { foldName } from '../../classes/class-lookup';

/** Words that say, beyond doubt, that there is no allergy: « aucune », « pas d'allergie »… */
const NO_ALLERGY = /^(aucun|neant|pas|sans|none|noallerg|noknown|ningun|sinalerg|لا|بدون|دون)/;
/** A dash or a zero, which people type where there is nothing to write. */
const NOTHING_WRITTEN = /^[^\p{L}1-9]*$/u;

/** `null` erases what is stored, `undefined` leaves it: only a plain « aucune » erases. */
export function readAllergies(typed: string | undefined): string | null | undefined {
  if (!typed) return undefined;
  if (!NOTHING_WRITTEN.test(typed) && !saysNothing(typed)) return typed;
  return erasesAllergies(typed) ? null : undefined;
}

export const erasesAllergies = (typed: string | undefined): boolean =>
  typed !== undefined && saysNothing(typed) && NO_ALLERGY.test(foldName(typed));
