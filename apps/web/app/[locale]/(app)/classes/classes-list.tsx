'use client';

import type { Route } from 'next';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { YearSelect } from '@/components/classes/year-select';
import { ConfirmAction } from '@/components/crud/confirm-action';
import { ResourceListPage } from '@/components/crud/resource-list-page';
import { Button } from '@/components/ui/button';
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
        <ul className="divide-y divide-border overflow-hidden rounded-lg border bg-card">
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
    <li className="flex items-center justify-between gap-4 px-4 py-3 transition hover:bg-muted/40">
      <Link href={`/classes/${id}` as Route} className="min-w-0 flex-1 py-1">
        <p className="text-sm font-medium">{name}</p>
        <p className="mt-1 text-xs text-muted-foreground">
          {list([
            tCommon('labelled', { label: tField('level'), value: level }),
            tStudents('count', { count }),
          ])}
        </p>
        {lessonsToReassign > 0 && (
          <p className="mt-1 text-xs text-ambre-700">
            {tSchedule('lessonsToReassign', { count: lessonsToReassign })}
          </p>
        )}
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
            className="text-destructive hover:text-destructive"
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
