/** What was typed one after the other, "CP, CE1", with a French or an Arabic comma: each thing once. */
export function typedList(typed: string): string[] {
  const things = typed.split(/[,،]/).map((thing) => thing.trim());
  return [...new Set(things.filter(Boolean))];
}
