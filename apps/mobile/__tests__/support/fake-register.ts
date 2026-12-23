import { act } from 'react-test-renderer';

import { refuse } from './fake-school-api';

const LARGEST_PAGE = 100;
const DEFAULT_PAGE = 25;
const WITHOUT_PAGE = 500;
const KNOWN_PARAMETERS = ['page', 'pageSize', 'search'];

/**
 * One list of the API, as strict as the real one: only known parameters, 100 rows
 * a page at most, the first 500 when no page is asked for. `textOf` is what a
 * search looks in. Give the result to `fakeSchoolApi`.
 */
export function fakeRegister<T extends { id: string }>(
  path: string,
  rows: T[],
  textOf: (row: T) => string = () => '',
) {
  let live = [...rows];

  const list = ({ searchParams }: URL) => {
    const asked = (name: string) => Number(searchParams.get(name) ?? 0);
    const isUnknown = [...searchParams.keys()].some((key) => !KNOWN_PARAMETERS.includes(key));
    if (isUnknown || asked('pageSize') > LARGEST_PAGE) return refuse(400);
    const isPaged = searchParams.has('page') || searchParams.has('pageSize');
    const pageSize = isPaged ? asked('pageSize') || DEFAULT_PAGE : WITHOUT_PAGE;
    const page = asked('page') || 1;
    const typed = (searchParams.get('search') ?? '').toLowerCase();
    const found = live.filter((row) => textOf(row).toLowerCase().includes(typed));
    return { items: found.slice((page - 1) * pageSize, page * pageSize), total: found.length };
  };

  const removals = rows.map((row) => [
    `DELETE ${path}/${row.id}`,
    () => {
      live = live.filter((other) => other !== row);
      return {};
    },
  ]);
  return { [`GET ${path}`]: list, [`POST ${path}`]: () => ({}), ...Object.fromEntries(removals) };
}

const LOOK_AGAIN_MS = 20;
const LONGEST_WAIT_MS = 5_000;

/** Waits for what comes after a pause, like the results of a search. */
export async function until(isTrue: () => boolean): Promise<void> {
  // Counted, not read on the clock: a test may have stopped it.
  for (let waited = 0; !isTrue(); waited += LOOK_AGAIN_MS) {
    if (waited > LONGEST_WAIT_MS) throw new Error('It never happened');
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, LOOK_AGAIN_MS));
    });
  }
}
