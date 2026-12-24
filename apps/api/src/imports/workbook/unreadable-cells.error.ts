/** Some cells hold an error (`#N/A`) where a value is expected: taken for blank, it would be lost. */
export class UnreadableCellsError extends Error {
  /** @param cells Where they are, as a spreadsheet names them: `B7`. */
  constructor(readonly cells: string[]) {
    super('This sheet has cells in error');
  }
}
