import type { Messages } from 'next-intl';

/** A file of `messages/<language>/`: the texts of a part of Klasso. */
export type Domain = keyof Messages;

/** What any page may show: common words, refusals of the server, the question about cookies. */
export const EVERYWHERE = ['common', 'cookies', 'errors'] as const satisfies Domain[];

/** The texts of these domains, and no others: what a page receives travels with it. */
export function pickTexts<D extends Domain>(
  messages: Pick<Messages, D>,
  domains: readonly D[],
): Pick<Messages, D> {
  return Object.fromEntries(domains.map((domain) => [domain, messages[domain]])) as Pick<
    Messages,
    D
  >;
}
