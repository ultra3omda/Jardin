'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { YearSelect } from '@/components/classes/year-select';
import { ConfirmAction } from '@/components/crud/confirm-action';
import { ResourceListPage } from '@/components/crud/resource-list-page';
import { Button } from '@/components/ui/button';
import { deleteClass, useClasses, type SchoolClass } from '@/lib/api/classes';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { yearsOf, yearToShow } from '@/lib/school/class-years';
import { useCurrentSchoolYear } from '@/lib/school/use-current-school-year';
import { useToast } from '@/lib/ui/use-toast';

import { ClassCard } from './class-card';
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
        <ul className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
          {shown.map((schoolClass) => (
            <ClassCard
              key={schoolClass.id}
              schoolClass={schoolClass}
              isCurrent={year === currentYear}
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
