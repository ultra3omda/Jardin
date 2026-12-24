/**
 * Addresses at which nobody will ever read a mail. An import that knows no real
 * address still has to fill the column: it uses `.invalid`, which RFC 2606 keeps
 * for that. The first import wrote a name of ours, where no mailbox was opened.
 */
const UNDELIVERABLE = /[@.](?:invalid|import\.klasso\.tn)$/i;

/** A mail sent there can only bounce, and bounces cost the whole platform its sending. */
export function isUndeliverableEmail(address: string): boolean {
  return UNDELIVERABLE.test(address.trim());
}
