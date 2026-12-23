/** A pupil in a list of the school: the family name first, in capitals. */
export function pupilName({
  firstName,
  lastName,
}: {
  firstName: string;
  lastName: string;
}): string {
  return `${lastName.toUpperCase()} ${firstName}`;
}
