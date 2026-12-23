import { expect, it } from 'vitest';

import { clientSources } from '@/lib/api/__tests__/client-sources';

/**
 * An invitation from "Klasso" that opened a page called "École SaaS", with a
 * private mailbox as only contact, looked like phishing.
 */
it('calls the product Klasso, and gives no private address', () => {
  const offenders = clientSources
    .filter(({ code }) => /cole SaaS|@gmail\.com/.test(code))
    .map(({ path }) => path);

  expect(offenders).toEqual([]);
});
