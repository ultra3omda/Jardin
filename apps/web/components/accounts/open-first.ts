/** The accounts in use, then the closed ones, each in the order they came. */
export function openFirst<T extends { deletedAt: string | null }>(accounts: readonly T[]): T[] {
  return [
    ...accounts.filter((account) => !account.deletedAt),
    ...accounts.filter((account) => account.deletedAt),
  ];
}
