/**
 * No school ever sees or changes another one, and no family another family.
 *
 * Every route that a school may use is called by each of its roles, with rows
 * of other schools and other families, then with their own. The routes and what
 * they accept are read from the code, so a new one is covered from the start.
 */
import * as bcrypt from 'bcrypt';
import type { Response } from 'supertest';
import { afterAll, describe, expect, it, vi } from 'vitest';

import type * as ReactPdfModule from '../src/common/pdf/react-pdf';
import { R2Service } from '../src/common/r2/r2.service';
import { AccountsHarness, FIXTURE_PASSWORD } from './support/accounts-harness';
import { routesOf } from './support/routes';
import { createSchools, deleteSchoolsMarked, type School } from './support/school';
import { fingerprintOf, linksBetweenSchools } from './support/school-data';
import { describeAnswer, setState, visit, visitorsOf } from './support/visits';

// The library is pure ESM: the way production loads it does not exist under Vitest.
vi.mock('../src/common/pdf/react-pdf', async (original) => {
  const pdf = await original<typeof ReactPdfModule>();
  const library = await import('@react-pdf/renderer');
  return { ...pdf, loadReactPdf: () => pdf.withArabic(library as never) };
});

const FAST_BCRYPT_ROUNDS = 4;
const ONE_ROUTE_TIMEOUT_MS = 20_000;
/** For several hundred schools. */
const CLEANING_TIMEOUT_MS = 60_000;

/** Opens a payment at the bank, and names no row. */
const NOT_VISITED = ['POST /payments/checkout'];

/**
 * A request was understood when it succeeds, or when what stops it is the state
 * of the rows it names: they were found.
 */
function isUnderstood({ ok, status, text }: Response): boolean {
  return ok || status === 409 || /ALREADY|IN_USE/i.test(text);
}

describe('Boundaries between schools (e2e)', async () => {
  vi.stubEnv('R2_PUBLIC_URL', 'https://storage.test');
  const harness = await AccountsHarness.start('boundaries');
  const db = harness.prisma;
  standInForStorage(harness.app.get(R2Service));

  const plans = routesOf(harness.app)
    .filter(({ name }) => !NOT_VISITED.includes(name))
    .flatMap((route) => visitorsOf(route).map((role) => ({ route, role })));
  const [other, ...own] = (await createSchools(
    db,
    ['other', ...plans.keys()].map((name) => `${harness.scope}-${name}`),
    await bcrypt.hash(FIXTURE_PASSWORD, FAST_BCRYPT_ROUNDS),
  )) as [School, ...School[]];
  // A file before this one emptied the tables. Counted then, they are still thought empty, and a query
  // that joins three of them reads each one whole for every row of the others: ninety seconds.
  await db.$executeRawUnsafe('ANALYZE');
  const visits = plans.map((plan, position) => ({ ...plan, school: own[position]! }));
  const routes = [...new Set(plans.map(({ route }) => route))];

  afterAll(async () => {
    await deleteSchoolsMarked(db, harness.scope);
    await harness.stop();
    vi.unstubAllEnvs();
  }, CLEANING_TIMEOUT_MS);

  it.each(routes.map((route) => [route.name, route] as const))(
    '%s',
    async (_name, route) => {
      await setState(db, route, other);
      const before = await fingerprintOf(db, other);
      const breaches: string[] = [];
      const answers: Response[] = [];
      for (const planned of visits.filter((plan) => plan.route === route)) {
        await setState(db, route, planned.school);
        const { breaches: found, own: answer } = await visit(harness, planned, other);
        breaches.push(...found);
        answers.push(answer);
      }
      const after = await fingerprintOf(db, other);
      await setState(db, route, other, false);

      expect(breaches, breaches.join('\n')).toEqual([]);
      expect(after).toEqual(before);
      // Otherwise the refusals above prove nothing.
      if (!answers.some(isUnderstood)) expect.fail(answers.map(describeAnswer).join('\n'));
    },
    ONE_ROUTE_TIMEOUT_MS,
  );

  it('links no row to a row of another school', async () => {
    const links = await linksBetweenSchools(db, [other, ...own]);
    expect(links, links.join('\n')).toEqual([]);
  });
});

/** Files are kept by a service outside, that is not there during the tests. */
function standInForStorage(storage: R2Service): void {
  vi.spyOn(storage, 'isEnabled').mockReturnValue(true);
  vi.spyOn(storage, 'putBuffer').mockResolvedValue();
  vi.spyOn(storage, 'signedGetUrl').mockResolvedValue('https://storage.test/get');
  vi.spyOn(storage, 'signedPutUrl').mockResolvedValue('https://storage.test/put');
}
