import { refuse } from './fake-school-api';

interface Write {
  method: string;
  path: string;
  body: unknown;
}

const LARGEST_PAGE = 100;
const DEFAULT_PAGE = 25;
const WITHOUT_PAGE = 500;

/**
 * One list of the API with its writes, as strict as the real one: only known
 * parameters, 100 rows a page at most, 500 when no page is asked for. `textOf`
 * is what a search looks in. Give `routes` to `fakeSchoolApi`.
 */
export function fakeRegister<T extends { id: string }>(
  path: string,
  rows: T[],
  textOf: (row: T) => string = () => '',
) {
  let live = [...rows];
  const writes: Write[] = [];
  const known = ['page', 'pageSize', 'search'];

  const list = ({ searchParams }: URL) => {
    const asked = (name: string) => Number(searchParams.get(name) ?? 0);
    const isUnknown = [...searchParams.keys()].some((key) => !known.includes(key));
    if (isUnknown || asked('pageSize') > LARGEST_PAGE) return refuse(400);
    const isPaged = searchParams.has('page') || searchParams.has('pageSize');
    const pageSize = isPaged ? asked('pageSize') || DEFAULT_PAGE : WITHOUT_PAGE;
    const page = asked('page') || 1;
    const typed = (searchParams.get('search') ?? '').toLowerCase();
    const found = live.filter((row) => textOf(row).toLowerCase().includes(typed));
    const items = found.slice((page - 1) * pageSize, page * pageSize);
    return { items, total: found.length, page, pageSize };
  };

  const answer = (url: URL, init: RequestInit = {}) => {
    const { method = 'GET', body } = init;
    if (method === 'GET') return list(url);
    writes.push({ method, path: url.pathname, body: body ? JSON.parse(String(body)) : undefined });
    if (method === 'DELETE') live = live.filter((row) => !url.pathname.endsWith(`/${row.id}`));
    return method === 'DELETE' ? null : {};
  };

  const routes = Object.fromEntries(
    [path, ...rows.map((row) => `${path}/${row.id}`)].map((url) => [url, answer]),
  );
  return { routes, writes };
}
