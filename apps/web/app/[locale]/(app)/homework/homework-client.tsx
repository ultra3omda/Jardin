'use client';

import { useId, useState } from 'react';

import { ClassSelect } from '@/components/attendance/class-select';
import { ListPagination } from '@/components/crud/list-pagination';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { SELECT_CLASS } from '@/components/ui/field-styles';
import { PageHeader } from '@/components/ui/page-header';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import { useTaughtClasses } from '@/lib/api/classroom';
import { HOMEWORK_LIST_KEY, listHomework, type Homework } from '@/lib/api/homework';
import { useResource } from '@/lib/hooks/use-resource';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { HomeworkDialog } from './homework-dialog';
import { HomeworkRemoval } from './homework-removal';
import { HomeworkTable, type HomeworkAction } from './homework-table';

const PAGE_SIZE = 25;

/** The homework of the classes someone follows: to give, to correct, to follow. */
export function HomeworkClient() {
  const t = useSchoolTexts('homework');
  const [classId, setClassId] = useState('');
  const [page, setPage] = useState(1);
  const [isCreating, setCreating] = useState(false);
  const [opened, setOpened] = useState<{ action: HomeworkAction; homework: Homework } | null>(null);
  const { data, isLoading, refetch } = useResource([...HOMEWORK_LIST_KEY, classId, page], (token) =>
    listHomework(token, { classId, page, pageSize: PAGE_SIZE }),
  );
  const give = () => setCreating(true);
  // An empty list invites to give the first one itself: the button of the head steps back.
  const isInvited = data?.total === 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('title')}
        description={t('intro')}
        actions={
          <Button variant={isInvited ? 'outline' : 'default'} onClick={give}>
            {t('new')}
          </Button>
        }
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
        <ErrorRetry message={t('notLoaded')} onRetry={refetch} />
      ) : data.total === 0 ? (
        <EmptyState
          illustration="aucun-devoir"
          title={t('none')}
          description={t(classId ? 'noneInClass' : 'giveFirst')}
          action={{ label: t('give'), onClick: give }}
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
            counted={t('count', { count: data.total })}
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
          onDone={() => setOpened(null)}
          onCancel={() => setOpened(null)}
        />
      )}
    </div>
  );
}

function ClassFilter({ classId, onClass }: { classId: string; onClass: (id: string) => void }) {
  const tField = useSchoolTexts('fields');
  const tStudents = useSchoolTexts('students');
  const id = useId();
  const { groups } = useTaughtClasses();
  if (groups.length === 0) return null;
  return (
    <div>
      <label htmlFor={id} className="sr-only">
        {tField('class')}
      </label>
      <ClassSelect
        id={id}
        groups={groups}
        noClass={tStudents('allClasses')}
        value={classId}
        onChange={onClass}
        className={`${SELECT_CLASS} sm:w-72`}
      />
    </div>
  );
}
