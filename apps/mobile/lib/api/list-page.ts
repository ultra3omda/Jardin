import { fetchApi } from './client';

/** What the lists of the API answer when a page is asked for. */
export interface Page<T> {
  items: T[];
  /** Entries over all the pages. */
  total: number;
}

/** What narrows a list besides its search: `{ status: 'PENDING' }`. */
export type Filters = Readonly<Record<string, string | undefined>>;

export interface PageRequest {
  page: number;
  pageSize: number;
  search?: string;
  filters?: Filters;
}

export function fetchPage<T>(
  path: string,
  { page, pageSize, search, filters }: PageRequest,
): Promise<Page<T>> {
  const query = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
  for (const [name, value] of Object.entries({ search, ...filters })) {
    if (value) query.set(name, value);
  }
  return fetchApi<Page<T>>(`${path}?${query}`);
}

/** The API refuses longer pages. */
const LONGEST_PAGE = 100;

/**
 * Every entry of a list, one page after the other. For a screen that looks for
 * someone in it: whoever is missing from the list reads as having no entry.
 */
export async function everyPage<T extends { id: string }>(path: string): Promise<T[]> {
  const entries = new Map<string, T>();
  for (let page = 1; ; page += 1) {
    const { items, total } = await fetchPage<T>(path, { page, pageSize: LONGEST_PAGE });
    for (const item of items) entries.set(item.id, item);
    if (items.length === 0 || page * LONGEST_PAGE >= total) return [...entries.values()];
  }
}
