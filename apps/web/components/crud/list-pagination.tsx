'use client';

import { useTranslations } from 'next-intl';
import { useEffect } from 'react';

import { Button } from '@/components/ui/button';

export interface ListPaginationProps {
  page: number;
  pageSize: number;
  total: number;
  /** How many there are in all, as the language counts them: « 12 observations ». */
  counted: string;
  onPage: (page: number) => void;
}

/** How many there are in all, and the way to the other pages when they do not fit on one. */
export function ListPagination({ page, pageSize, total, counted, onPage }: ListPaginationProps) {
  const t = useTranslations('common');
  const pageCount = Math.ceil(total / pageSize);
  // What was just removed may have been alone on the last page.
  const isPastTheEnd = pageCount > 0 && page > pageCount;
  useEffect(() => {
    if (isPastTheEnd) onPage(pageCount);
  }, [isPastTheEnd, onPage, pageCount]);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
      <p className="tabular-nums text-muted-foreground">{counted}</p>
      {pageCount > 1 && (
        <nav aria-label={t('pages')} className="flex items-center gap-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => onPage(page - 1)}
          >
            {t('previous')}
          </Button>
          <span className="tabular-nums text-muted-foreground">
            {t('pageOf', { page, pages: pageCount })}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page >= pageCount}
            onClick={() => onPage(page + 1)}
          >
            {t('next')}
          </Button>
        </nav>
      )}
    </div>
  );
}
