/** A field left empty is the same whether a form writes it '', null or nothing at all. */
const isSame = (before: unknown, after: unknown): boolean =>
  Array.isArray(before) && Array.isArray(after)
    ? before.length === after.length && before.every((item, at) => item === after[at])
    : (before ?? '') === (after ?? '');

/**
 * The fields of a form that no longer say what it was opened with. Only those are sent:
 * a colleague may have written in the others meanwhile.
 */
export function changedFields<T extends object>(opened: T, typed: T): (keyof T)[] {
  return (Object.keys(opened) as (keyof T)[]).filter(
    (field) => !isSame(opened[field], typed[field]),
  );
}

/** Of what is about to be sent, the fields that were changed. */
export function onlyChanged<Input extends object>(
  input: Input,
  changed: readonly PropertyKey[],
): Partial<Input> {
  const kept = Object.entries(input).filter(([field]) => changed.includes(field));
  return Object.fromEntries(kept) as Partial<Input>;
}

/** What a form shows once saved: what is kept now, and what was typed since it was sent. */
export function onceSaved<T extends object>(kept: T, sent: T, typed: T): T {
  return { ...kept, ...onlyChanged(typed, changedFields(sent, typed)) };
}
