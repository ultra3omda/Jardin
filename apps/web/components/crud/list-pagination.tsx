import { Button } from '@/components/ui/button';

export interface ListPaginationProps {
  page: number;
  pageSize: number;
  total: number;
  /** What is counted, in the plural: "observations". */
  noun: string;
  onPage: (page: number) => void;
}

/** How many there are in all, and the way to the other pages when they do not fit on one. */
export function ListPagination({ page, pageSize, total, noun, onPage }: ListPaginationProps) {
  const pageCount = Math.ceil(total / pageSize);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
      <p className="text-muted-foreground">
        {total} {noun}
      </p>
      {pageCount > 1 && (
        <nav aria-label="Pagination" className="flex items-center gap-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => onPage(page - 1)}
          >
            Précédent
          </Button>
          <span className="text-muted-foreground">
            Page {page} sur {pageCount}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page >= pageCount}
            onClick={() => onPage(page + 1)}
          >
            Suivant
          </Button>
        </nav>
      )}
    </div>
  );
}
