'use client';

import type { Route } from 'next';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { YearSelect } from '@/components/classes/year-select';
import { ConfirmAction } from '@/components/crud/confirm-action';
import { ResourceListPage } from '@/components/crud/resource-list-page';
import { Button } from '@/components/ui/button';
import { StatusChip } from '@/components/ui/status-chip';
import { Link } from '@/i18n/routing';
import { deleteClass, useClasses, type SchoolClass } from '@/lib/api/classes';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { yearsOf, yearToShow } from '@/lib/school/class-years';
import { useCurrentSchoolYear } from '@/lib/school/use-current-school-year';
import { useToast } from '@/lib/ui/use-toast';

import { ClassFormDialog } from './class-form-dialog';

/** What the page is doing on top of the list. */
type Task = { kind: 'create' } | { kind: 'edit' | 'delete'; schoolClass: SchoolClass };

/** V4 — the classes of one school year, the one in progress to begin with. */
export function ClassesList() {
  const isAdmin = useAuthStore((s) => s.user?.role === 'SCHOOL_ADMIN');
  const t = useSchoolTexts('classes');
  const toast = useToast();
  const currentYear = useCurrentSchoolYear();
  const { data: classes = [], isLoading, isError, refetch } = useClasses();
  const [chosenYear, setChosenYear] = useState<string | null>(null);
  const [task, setTask] = useState<Task | null>(null);

  const year = chosenYear ?? yearToShow(classes, currentYear);
  const shown = classes.filter((c) => c.schoolYear === year);
  const create = () => setTask({ kind: 'create' });

  function showSaved(saved: SchoolClass) {
    setTask(null);
    setChosenYear(saved.schoolYear);
    toast.success(t(task?.kind === 'edit' ? 'saved' : 'created'));
  }

  return (
    <>
      <ResourceListPage
        title={t('title')}
        description={t('intro')}
        action={
          <div className="flex flex-wrap items-center gap-2">
            {classes.length > 0 && (
              <YearSelect
                years={yearsOf(classes, currentYear)}
                value={year}
                onChange={setChosenYear}
              />
            )}
            {isAdmin && <Button onClick={create}>{t('new')}</Button>}
          </div>
        }
        isLoading={isLoading}
        isError={isError}
        isEmpty={shown.length === 0}
        onRetry={refetch}
        errorMessage={t('notLoaded')}
        emptyIllustration="aucun-groupe"
        emptyTitle={t('noneIn', { year })}
        emptyDescription={isAdmin ? t('createFirst') : undefined}
        emptyAction={isAdmin ? { label: t('new'), onClick: create } : undefined}
      >
        <ul className="divide-y divide-hairline overflow-hidden rounded-lg border border-hairline bg-card">
          {shown.map((schoolClass) => (
            <ClassRow
              key={schoolClass.id}
              schoolClass={schoolClass}
              onTask={isAdmin ? (kind) => setTask({ kind, schoolClass }) : undefined}
            />
          ))}
        </ul>
      </ResourceListPage>

      {(task?.kind === 'create' || task?.kind === 'edit') && (
        <ClassFormDialog
          schoolClass={task.kind === 'edit' ? task.schoolClass : undefined}
          proposedYear={year > currentYear ? year : currentYear}
          onClose={() => setTask(null)}
          onSaved={showSaved}
        />
      )}
      {task?.kind === 'delete' && (
        <DeleteClass schoolClass={task.schoolClass} onClose={() => setTask(null)} />
      )}
    </>
  );
}

interface ClassRowProps {
  schoolClass: SchoolClass;
  /** Left out for those who can only read. */
  onTask?: (kind: 'edit' | 'delete') => void;
}

function ClassRow({ schoolClass, onTask }: ClassRowProps) {
  const tCommon = useTranslations('common');
  const tField = useSchoolTexts('fields');
  const tStudents = useSchoolTexts('students');
  const tSchedule = useSchoolTexts('schedule');
  const { list } = useFormats();
  const { id, name, level, studentCount: count = 0, lessonsToReassign = 0 } = schoolClass;
  return (
    // The whole line opens the class: its link takes all the room its buttons leave.
    <li className="flex flex-wrap items-center gap-x-4 pe-2 hover:bg-accent">
      <Link
        href={`/classes/${id}` as Route}
        className="flex min-h-14 min-w-0 flex-1 basis-56 flex-col justify-center gap-0.5 px-4 py-2 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
      >
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="text-base font-medium text-foreground">{name}</span>
          {lessonsToReassign > 0 && (
            <StatusChip role="caution">
              {tSchedule('lessonsToReassign', { count: lessonsToReassign })}
            </StatusChip>
          )}
        </span>
        <span className="text-sm tabular-nums text-muted-foreground">
          {list([
            tCommon('labelled', { label: tField('level'), value: level }),
            tStudents('count', { count }),
          ])}
        </span>
      </Link>
      {onTask && (
        <div className="flex shrink-0 items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            aria-label={tCommon('labelled', { label: tCommon('edit'), value: name })}
            onClick={() => onTask('edit')}
          >
            {tCommon('edit')}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="text-negative hover:bg-negative-soft"
            aria-label={tCommon('labelled', { label: tCommon('delete'), value: name })}
            onClick={() => onTask('delete')}
          >
            {tCommon('delete')}
          </Button>
        </div>
      )}
    </li>
  );
}

function DeleteClass({ schoolClass, onClose }: { schoolClass: SchoolClass; onClose: () => void }) {
  const t = useSchoolTexts('classes');
  const tCommon = useTranslations('common');
  const { id, name } = schoolClass;
  return (
    <ConfirmAction
      title={tCommon('deleteNamed', { name })}
      description={t('goesWith')}
      confirmLabel={tCommon('delete')}
      destructive
      action={(token) => deleteClass(token, id)}
      refresh={['classes']}
      done={t('removed')}
      onClose={onClose}
    />
  );
}
