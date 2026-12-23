/** The part of a long list that a screen asks for. */
export interface PageRequest {
  /** From 1. */
  page: number;
  /** 100 at most. */
  pageSize: number;
  /** Words of the name; the API ignores their order, the accents and the case. */
  search?: string;
}

/** The path of a list, for one page of it. */
export function pagePath(path: string, { page, pageSize, search }: PageRequest): string {
  const query = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
  if (search) query.set('search', search);
  return `${path}?${query}`;
}
