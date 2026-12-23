'use client';

import { BookOpen } from 'lucide-react';
import { useId, useState } from 'react';

import { ClassSelect } from '@/components/attendance/class-select';
import { ListPagination } from '@/components/crud/list-pagination';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { PageHeader } from '@/components/ui/page-header';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import { useTaughtClasses } from '@/lib/api/classroom';
import { HOMEWORK_LIST_KEY, listHomework, type Homework } from '@/lib/api/homework';
import { useResource } from '@/lib/hooks/use-resource';
import { HomeworkDialog } from './homework-dialog';
import { HomeworkRemoval } from './homework-removal';
import { HomeworkTable, type HomeworkAction } from './homework-table';

const PAGE_SIZE = 25;

/** The homework of the classes someone follows: to give, to correct, to follow. */
export function HomeworkClient() {
  const [classId, setClassId] = useState('');
  const [page, setPage] = useState(1);
  const [isCreating, setCreating] = useState(false);
  const [opened, setOpened] = useState<{ action: HomeworkAction; homework: Homework } | null>(null);
  const { data, isLoading, refetch } = useResource([...HOMEWORK_LIST_KEY, classId, page], (token) =>
    listHomework(token, { classId, page, pageSize: PAGE_SIZE }),
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Devoirs"
        description="Le travail donné à chaque classe, son échéance et ce qui a été rendu."
        actions={<Button onClick={() => setCreating(true)}>Nouveau devoir</Button>}
      />
      <ClassFilter
        classId={classId}
        onClass={(next) => {
          setClassId(next);
          setPage(1);
        }}
      />
      {isLoading ? (
        <TableSkeleton rows={5} cols={6} />
      ) : !data ? (
        <ErrorRetry message="Impossible de charger les devoirs." onRetry={refetch} />
      ) : data.total === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-8 w-8" aria-hidden="true" />}
          title="Aucun devoir"
          description={
            classId
              ? "Rien n'a encore été donné à cette classe."
              : 'Donnez le premier avec « Nouveau devoir ».'
          }
        />
      ) : (
        <>
          <HomeworkTable
            items={data.items}
            onOpen={(action, homework) => setOpened({ action, homework })}
          />
          <ListPagination
            page={page}
            pageSize={PAGE_SIZE}
            total={data.total}
            noun={data.total > 1 ? 'devoirs' : 'devoir'}
            onPage={setPage}
          />
        </>
      )}
      {isCreating && <HomeworkDialog onClose={() => setCreating(false)} />}
      {opened?.action === 'edit' && (
        <HomeworkDialog homework={opened.homework} onClose={() => setOpened(null)} />
      )}
      {opened?.action === 'delete' && (
        <HomeworkRemoval
          homework={opened.homework}
          onDone={() => {
            setOpened(null);
            // The page may have held this homework only.
            setPage(1);
          }}
          onCancel={() => setOpened(null)}
        />
      )}
    </div>
  );
}

function ClassFilter({ classId, onClass }: { classId: string; onClass: (id: string) => void }) {
  const id = useId();
  const { groups } = useTaughtClasses();
  if (groups.length === 0) return null;
  return (
    <div>
      <label htmlFor={id} className="sr-only">
        Classe
      </label>
      <ClassSelect
        id={id}
        groups={groups}
        noClass="Toutes les classes"
        value={classId}
        onChange={onClass}
      />
    </div>
  );
}
