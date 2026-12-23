import { ListPagination } from '@/components/crud/list-pagination';
import { ResourceListPage, type ResourceListPageProps } from '@/components/crud/resource-list-page';
import { Input } from '@/components/ui/input';
import type { PagedList } from '@/lib/hooks/use-paged-list';
import { cn } from '@/lib/utils';

/** The longest text the API searches for. */
const LONGEST_SEARCH = 100;

export interface SearchableListProps<T> extends Omit<
  ResourceListPageProps,
  'isLoading' | 'isError' | 'isEmpty' | 'onRetry'
> {
  list: PagedList<T>;
  /** What is counted: `['dossier', 'dossiers']`. */
  counted: readonly [one: string, many: string];
  /** Name of the search field; left out, the list has none. */
  searchLabel?: string;
}

/**
 * A list page that shows one page at a time and says how many entries there are in
 * all. Its search field stays in place while the list answers.
 */
export function SearchableList<T>({
  list,
  counted,
  searchLabel,
  action,
  emptyTitle,
  emptyDescription,
  emptyAction,
  children,
  ...page
}: SearchableListProps<T>) {
  const noun = counted[list.total > 1 ? 1 : 0];
  const isSearching = list.search !== '';
  const empty = isSearching
    ? {
        emptyTitle: `Aucun résultat pour « ${list.search} »`,
        emptyDescription: "Vérifiez l'orthographe, ou cherchez seulement une partie du nom.",
        emptyAction: { label: 'Effacer la recherche', onClick: () => list.onType('') },
      }
    : { emptyTitle, emptyDescription, emptyAction };

  return (
    <ResourceListPage
      {...page}
      {...empty}
      action={
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          {searchLabel && (
            <>
              <Input
                type="search"
                aria-label={searchLabel}
                placeholder={searchLabel}
                maxLength={LONGEST_SEARCH}
                value={list.typed}
                onChange={(event) => list.onType(event.target.value)}
                className="sm:w-64"
              />
              <p role="status" className="sr-only">
                {isSearching &&
                  !list.isStale &&
                  !list.isLoading &&
                  `Résultat : ${list.total} ${noun}`}
              </p>
            </>
          )}
          {action}
        </div>
      }
      isLoading={list.isLoading}
      isError={list.isError}
      isEmpty={list.total === 0}
      onRetry={list.refetch}
    >
      <div aria-busy={list.isStale} className={cn(list.isStale && 'opacity-60')}>
        {children}
      </div>
      <ListPagination
        page={list.page}
        pageSize={list.pageSize}
        total={list.total}
        noun={counted[0]}
        onPage={list.onPage}
      />
    </ResourceListPage>
  );
}
