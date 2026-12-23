/**
 * The fields of a form that no longer say what is stored. Only those are sent:
 * a colleague may have corrected the others meanwhile.
 */
export function changedFields<T extends object>(stored: T, values: T): (keyof T)[] {
  return (Object.keys(stored) as (keyof T)[]).filter((field) => values[field] !== stored[field]);
}
