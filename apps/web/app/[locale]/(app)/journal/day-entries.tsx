'use client';

import { BookOpen } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { ConfirmedAction } from '@/components/crud/confirmed-action';
import { ListPagination } from '@/components/crud/list-pagination';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import { deleteDailyLog, listJournal, type DailyLog } from '@/lib/api/journal';
import { useResource } from '@/lib/hooks/use-resource';
import { useFormats } from '@/lib/i18n/use-formats';
import { JournalCard } from './journal-card';

const PAGE_SIZE = 24;

export interface DayEntriesProps {
  /** Empty for all the classes. */
  classId: string;
  date: string;
  onEdit: (entry: DailyLog) => void;
  onSeeDay: (day: string) => void;
}

/** What is written about the children for one day. */
export function DayEntries({ classId, date, onEdit, onSeeDay }: DayEntriesProps) {
  const t = useTranslations('journal');
  const tCommon = useTranslations('common');
  const { longDay } = useFormats();
  const [page, setPage] = useState(1);
  const [removing, setRemoving] = useState<DailyLog | null>(null);
  const { data, isLoading, isError, refetch } = useResource(
    ['journal', 'day', classId, date, page],
    (token) => listJournal(token, { classId, date, page, pageSize: PAGE_SIZE }),
  );

  if (isLoading) return <TableSkeleton rows={5} cols={3} />;
  if (isError && !data) {
    return <ErrorRetry message={t('notLoaded')} onRetry={refetch} />;
  }
  const { items = [], total = 0 } = data ?? {};
  if (total === 0) return <NothingThatDay classId={classId} date={date} onSeeDay={onSeeDay} />;

  return (
    <section className="space-y-4">
      <h2 className="text-base font-semibold text-navy-900">{longDay(date)}</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((entry) => (
          <JournalCard
            key={entry.id}
            entry={entry}
            actions={
              <>
                <Button
                  variant="outline"
                  size="sm"
                  aria-label={tCommon('labelled', {
                    label: tCommon('edit'),
                    value: entry.studentName,
                  })}
                  onClick={() => onEdit(entry)}
                >
                  {tCommon('edit')}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-destructive"
                  aria-label={tCommon('labelled', {
                    label: tCommon('delete'),
                    value: entry.studentName,
                  })}
                  onClick={() => setRemoving(entry)}
                >
                  {tCommon('delete')}
                </Button>
              </>
            }
          />
        ))}
      </div>
      <ListPagination
        page={page}
        pageSize={PAGE_SIZE}
        total={total}
        counted={t('count', { count: total })}
        onPage={setPage}
      />
      {removing && (
        <ConfirmedAction
          title={t('removeQuestion')}
          description={t('removeText', {
            name: removing.studentName,
            day: longDay(removing.date),
          })}
          confirmLabel={tCommon('delete')}
          destructive
          act={(token) => deleteDailyLog(token, removing.id)}
          outdates={['journal']}
          done={t('removed')}
          notDone={t('notRemoved')}
          onDone={() => setRemoving(null)}
          onCancel={() => setRemoving(null)}
        />
      )}
    </section>
  );
}

/** An empty day is usual on Sundays and holidays: leads to the last one that is written. */
function NothingThatDay({ classId, date, onSeeDay }: Omit<DayEntriesProps, 'onEdit'>) {
  const t = useTranslations('journal');
  const { longDay } = useFormats();
  const { data } = useResource(['journal', 'latest', classId], (token) =>
    listJournal(token, { classId, page: 1, pageSize: 1 }),
  );
  const latest = data?.items[0]?.date;
  return (
    <EmptyState
      icon={<BookOpen className="h-8 w-8" aria-hidden="true" />}
      title={t('nothingOn', { day: longDay(date) })}
      description={t(latest ? 'othersUnchanged' : 'fillFirst')}
      action={
        latest && latest !== date
          ? { label: t('seeDay', { day: longDay(latest) }), onClick: () => onSeeDay(latest) }
          : undefined
      }
    />
  );
}
