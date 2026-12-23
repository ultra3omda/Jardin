import { expect, it } from 'vitest';

import { clientSources } from '@/lib/api/__tests__/client-sources';

/** Files of other owners. Take one off the list when it is corrected, never add any. */
const NOT_CORRECTED_YET = new Set(['app/[locale]/(app)/profile/page.tsx', 'lib/tenant/brand.ts']);

/**
 * An invitation from "Klasso" that opened a page called "École SaaS", with a
 * private mailbox as only contact, looked like phishing.
 */
it('calls the product Klasso, and gives no private address', () => {
  const offenders = clientSources
    .filter(({ path, code }) => !NOT_CORRECTED_YET.has(path) && /cole SaaS|@gmail\.com/.test(code))
    .map(({ path }) => path);

  expect(offenders).toEqual([]);
});
