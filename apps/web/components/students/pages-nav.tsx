import type { ReactNode } from 'react';

import { Button } from '@/components/ui/button';

interface Props {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
  /** What is counted, on the left: "312 élèves". */
  children: ReactNode;
}

/** Previous and next page of a list. Nothing when everything fits on one page. */
export function PagesNav({ page, totalPages, onChange, children }: Props) {
  if (totalPages < 2) return null;
  return (
    <nav className="flex items-center justify-between text-sm" aria-label="Pagination">
      <span className="text-muted-foreground">
        {children} · page {page}/{totalPages}
      </span>
      <div className="flex gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={page <= 1}
          onClick={() => onChange(page - 1)}
        >
          ← Précédent
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={page >= totalPages}
          onClick={() => onChange(page + 1)}
        >
          Suivant →
        </Button>
      </div>
    </nav>
  );
}
