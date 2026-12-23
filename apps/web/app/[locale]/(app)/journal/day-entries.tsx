'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { BookOpen } from 'lucide-react';
import { useState } from 'react';

import { ListPagination } from '@/components/crud/list-pagination';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import { formatDay } from '@/lib/api/classroom';
import { deleteDailyLog, listJournal, type DailyLog } from '@/lib/api/journal';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useResource } from '@/lib/hooks/use-resource';
import { useToast } from '@/lib/ui/use-toast';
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
  const [page, setPage] = useState(1);
  const [removing, setRemoving] = useState<DailyLog | null>(null);
  const { data, isLoading, isError, refetch } = useResource(
    ['journal', 'day', classId, date, page],
    (token) => listJournal(token, { classId, date, page, pageSize: PAGE_SIZE }),
  );

  if (isLoading) return <TableSkeleton rows={5} cols={3} />;
  if (isError && !data) {
    return <ErrorRetry message="Impossible de charger le journal." onRetry={refetch} />;
  }
  const { items = [], total = 0 } = data ?? {};
  if (total === 0) return <NothingThatDay classId={classId} date={date} onSeeDay={onSeeDay} />;

  return (
    <section className="space-y-4">
      <h2 className="text-base font-semibold text-navy-900">{formatDay(date, 'full')}</h2>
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
                  aria-label={`Modifier : ${entry.studentName}`}
                  onClick={() => onEdit(entry)}
                >
                  Modifier
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-destructive"
                  aria-label={`Supprimer : ${entry.studentName}`}
                  onClick={() => setRemoving(entry)}
                >
                  Supprimer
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
        noun="entrées"
        onPage={setPage}
      />
      <RemoveEntry
        entry={removing}
        onDone={() => {
          setRemoving(null);
          // The page may have held this entry only.
          setPage(1);
        }}
        onCancel={() => setRemoving(null)}
      />
    </section>
  );
}

/** An empty day is usual on Sundays and holidays: leads to the last one that is written. */
function NothingThatDay({ classId, date, onSeeDay }: Omit<DayEntriesProps, 'onEdit'>) {
  const { data } = useResource(['journal', 'latest', classId], (token) =>
    listJournal(token, { classId, page: 1, pageSize: 1 }),
  );
  const latest = data?.items[0]?.date;
  return (
    <EmptyState
      icon={<BookOpen className="h-8 w-8" aria-hidden="true" />}
      title={`Rien n'est noté pour le ${formatDay(date, 'full')}`}
      description={
        latest ? "Les autres jours n'ont pas changé." : 'Commencez par remplir la journée.'
      }
      action={
        latest && latest !== date
          ? { label: `Voir le ${formatDay(latest, 'full')}`, onClick: () => onSeeDay(latest) }
          : undefined
      }
    />
  );
}

function RemoveEntry({
  entry,
  onDone,
  onCancel,
}: {
  entry: DailyLog | null;
  onDone: () => void;
  onCancel: () => void;
}) {
  const token = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const toast = useToast();
  const errorMessage = useErrorMessage();
  const removal = useMutation({
    mutationFn: (id: string) => deleteDailyLog(requireToken(token), id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['journal'] });
      toast.success('Entrée supprimée.');
      onDone();
    },
    onError: (error) => {
      toast.error(`L'entrée n'est pas supprimée. ${errorMessage(error)}`);
      onCancel();
    },
  });

  return (
    <ConfirmDialog
      open={entry !== null}
      title="Supprimer cette entrée ?"
      description={
        entry
          ? `${entry.studentName}, ${formatDay(entry.date, 'full')} : les parents ne la verront plus.`
          : undefined
      }
      confirmLabel="Supprimer"
      destructive
      loading={removal.isPending}
      onConfirm={() => entry && removal.mutate(entry.id)}
      onCancel={onCancel}
    />
  );
}
