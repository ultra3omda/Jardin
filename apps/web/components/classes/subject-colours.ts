/** The eight pale tints of the timetable: a subject is a category, not a status. */
const COLOURS = [
  'bg-category-1 text-category-1-ink border-category-1-edge',
  'bg-category-2 text-category-2-ink border-category-2-edge',
  'bg-category-3 text-category-3-ink border-category-3-edge',
  'bg-category-4 text-category-4-ink border-category-4-edge',
  'bg-category-5 text-category-5-ink border-category-5-edge',
  'bg-category-6 text-category-6-ink border-category-6-edge',
  'bg-category-7 text-category-7-ink border-category-7-edge',
  'bg-category-8 text-category-8-ink border-category-8-edge',
];

/** Comes from the name alone, so that a subject has the same colour in most classes. */
const rankOf = (subject: string) =>
  [...subject].reduce((rank, letter) => (rank * 31 + letter.charCodeAt(0)) % 9973, 0);

/** The colour of one name alone, out of a timetable: a subject of a list, the level of a class. */
export const colourOf = (name: string): string => COLOURS[rankOf(name) % COLOURS.length]!;

/**
 * A colour for each subject of a timetable, whatever the language the school writes them in.
 * Two subjects share one only when there are more subjects than colours.
 */
export function subjectColours(subjects: readonly string[]): ReadonlyMap<string, string> {
  return [...new Set(subjects)].sort().reduce((chosen, subject) => {
    const first = rankOf(subject) % COLOURS.length;
    const inOrder = [...COLOURS.slice(first), ...COLOURS.slice(0, first)];
    const taken = [...chosen.values()];
    const colour = inOrder.find((one) => !taken.includes(one)) ?? inOrder[0]!;
    return new Map([...chosen, [subject, colour]]);
  }, new Map<string, string>());
}
