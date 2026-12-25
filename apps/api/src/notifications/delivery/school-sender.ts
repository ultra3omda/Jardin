/** What has a meaning of its own in the header of a mail. */
const HEADER_SYNTAX = /[\p{Cc}"<>()[\]\\,;:@]+/gu;

/**
 * `from` as the provider expects it: the name of the school, whom the reader
 * knows, on the address Klasso may send from.
 */
export function schoolSender(schoolName: string, from: string): string {
  const name = schoolName.replace(HEADER_SYNTAX, ' ').replace(/\s+/g, ' ').trim();
  const address = /<([^<>]+)>/.exec(from)?.[1] ?? from;
  return name === '' ? from : `${name} <${address}>`;
}
