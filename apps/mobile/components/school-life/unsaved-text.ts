/** Says how much would be lost by leaving a screen now. */
export function unsavedText(count: number): string {
  return count > 1
    ? `${count} modifications ne sont pas enregistrées`
    : "1 modification n'est pas enregistrée";
}
