/**
 * The public holidays of Tunisia that fall on the same day every year. Those of the
 * religious feasts are left out: the moon decides of them.
 */
export const PUBLIC_HOLIDAYS = [
  { key: 'women', name: 'Fête de la femme', on: '08-13' },
  { key: 'evacuation', name: 'Fête de l’évacuation', on: '10-15' },
  { key: 'revolution', name: 'Fête de la révolution', on: '12-17' },
  { key: 'new-year', name: 'Jour de l’an', on: '01-01' },
  { key: 'independence', name: 'Fête de l’indépendance', on: '03-20' },
  { key: 'martyrs', name: 'Journée des martyrs', on: '04-09' },
  { key: 'labour', name: 'Fête du travail', on: '05-01' },
  { key: 'republic', name: 'Fête de la République', on: '07-25' },
];

export function isPublicHoliday(day: string): boolean {
  return PUBLIC_HOLIDAYS.some(({ on }) => day.endsWith(`-${on}`));
}
