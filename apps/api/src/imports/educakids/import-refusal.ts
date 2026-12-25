/**
 * Why the import stops, in a sentence that is ours from end to end. Everything the
 * script prints is public: this is the only kind of error whose message is shown.
 */
export class ImportRefusal extends Error {
  override readonly name = 'ImportRefusal';
}
