/** Days of the timetable: 1 is Monday, as in the API. */
export const WEEK_DAYS = [
  'Lundi',
  'Mardi',
  'Mercredi',
  'Jeudi',
  'Vendredi',
  'Samedi',
  'Dimanche',
] as const;

export function dayName(dayOfWeek: number): string {
  return WEEK_DAYS[dayOfWeek - 1] ?? `Jour ${dayOfWeek}`;
}
