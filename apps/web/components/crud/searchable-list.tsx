import { useTranslations } from 'next-intl';

import { ListPagination } from '@/components/crud/list-pagination';
import { ResourceListPage, type ResourceListPageProps } from '@/components/crud/resource-list-page';
import { Input } from '@/components/ui/input';
import type { PagedList } from '@/lib/hooks/use-paged-list';

/** The longest text the API searches for. */
const LONGEST_SEARCH = 100;

export interface SearchableListProps<T> extends Omit<
  ResourceListPageProps,
  'isLoading' | 'isError' | 'isEmpty' | 'onRetry'
> {
  list: PagedList<T>;
  /** Says how many there are, as the language counts them: « 12 dossiers ». */
  counted: (total: number) => string;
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
  emptyIllustration,
  children,
  ...page
}: SearchableListProps<T>) {
  const t = useTranslations('common');
  const isSearching = list.search !== '';
  const empty = isSearching
    ? {
        emptyTitle: t('noResultFor', { text: list.search }),
        emptyDescription: t('checkSpelling'),
        emptyAction: { label: t('clearSearch'), onClick: () => list.onType('') },
      }
    : // The picture says that the list is empty, not that a search found nothing.
      { emptyTitle, emptyDescription, emptyAction, emptyIllustration };

  return (
    <ResourceListPage
      {...page}
      {...empty}
      action={
        <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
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
                {isSearching && !list.isStale && !list.isLoading && counted(list.total)}
              </p>
            </>
          )}
          {action}
        </div>
      }
      isLoading={list.isLoading}
      isError={list.isError}
      isEmpty={list.total === 0}
      isSearching={isSearching}
      onRetry={list.refetch}
    >
      {/* The rows of before stay readable while the new ones are on their way. */}
      <div aria-busy={list.isStale}>{children}</div>
      <ListPagination
        page={list.page}
        pageSize={list.pageSize}
        total={list.total}
        counted={counted(list.total)}
        onPage={list.onPage}
      />
    </ResourceListPage>
  );
}
