interface PersonName {
  firstName: string;
  lastName: string;
}

/**
 * French order, blind to accents and case. The database cannot do it: its
 * image sorts by byte, which puts "Élyes" after "Zouari" and "ben ali" after both.
 */
const NAME_COLLATOR = new Intl.Collator('fr', { sensitivity: 'base' });

/** Sort callback: last name, then first name. */
export function compareByName(a: PersonName, b: PersonName): number {
  return (
    NAME_COLLATOR.compare(a.lastName, b.lastName) || NAME_COLLATOR.compare(a.firstName, b.firstName)
  );
}
