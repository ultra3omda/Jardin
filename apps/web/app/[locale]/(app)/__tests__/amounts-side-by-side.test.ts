import { expect, it } from 'vitest';

import { clientSources } from '@/lib/api/__tests__/client-sources';

const SHOWS_AMOUNTS = /\bmoney\(/;
/** « grid-cols-3 », but not « sm:grid-cols-3 »: as many columns on a phone as on a wide screen. */
const SAME_COLUMNS_EVERYWHERE = /(?<![\w:-])grid-cols-[2-9]/;

/** « 1 234 567,890 TND » cannot be cut, and three of them are wider than a phone. */
it('never sets amounts in the same number of columns on a phone as on a wide screen', () => {
  const crowded = clientSources
    .filter(({ code }) => SHOWS_AMOUNTS.test(code) && SAME_COLUMNS_EVERYWHERE.test(code))
    .map(({ path }) => path);

  expect(crowded).toEqual([]);
});
