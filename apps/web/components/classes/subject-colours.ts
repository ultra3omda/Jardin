const COLOURS = [
  'bg-blue-100 text-blue-800 border-blue-200',
  'bg-green-100 text-green-800 border-green-200',
  'bg-purple-100 text-purple-800 border-purple-200',
  'bg-yellow-100 text-yellow-800 border-yellow-200',
  'bg-red-100 text-red-800 border-red-200',
  'bg-teal-100 text-teal-800 border-teal-200',
  'bg-pink-100 text-pink-800 border-pink-200',
  'bg-lime-100 text-lime-800 border-lime-200',
  'bg-indigo-100 text-indigo-800 border-indigo-200',
  'bg-orange-100 text-orange-800 border-orange-200',
  'bg-cyan-100 text-cyan-800 border-cyan-200',
];

/** Comes from the name alone, so that a subject has the same colour in most classes. */
const rankOf = (subject: string) =>
  [...subject].reduce((rank, letter) => (rank * 31 + letter.charCodeAt(0)) % 9973, 0);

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
