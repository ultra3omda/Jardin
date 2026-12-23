'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { Route } from 'next';
import { useState } from 'react';

import { YearSelect } from '@/components/classes/year-select';
import { ResourceListPage } from '@/components/crud/resource-list-page';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Link } from '@/i18n/routing';
import { deleteClass, useClasses, type SchoolClass } from '@/lib/api/classes';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { yearsOf, yearToShow } from '@/lib/school/class-years';
import { countStudents } from '@/lib/school/count-students';
import { useCurrentSchoolYear } from '@/lib/school/use-current-school-year';
import { useSchoolTerms } from '@/lib/school/use-school-terms';
import { useToast } from '@/lib/ui/use-toast';

import { ClassFormDialog } from './class-form-dialog';

/** What the page is doing on top of the list. */
type Task = { kind: 'create' } | { kind: 'edit' | 'delete'; schoolClass: SchoolClass };

/** V4 — the classes of one school year, the one in progress to begin with. */
export function ClassesList() {
  const isAdmin = useAuthStore((s) => s.user?.role === 'SCHOOL_ADMIN');
  const terms = useSchoolTerms();
  const toast = useToast();
  const currentYear = useCurrentSchoolYear();
  const { data: classes = [], isLoading, isError, refetch } = useClasses();
  const [chosenYear, setChosenYear] = useState<string | null>(null);
  const [task, setTask] = useState<Task | null>(null);

  const year = chosenYear ?? yearToShow(classes, currentYear);
  const shown = classes.filter((c) => c.schoolYear === year);
  const newClass = `+ ${terms.isKindergarten ? 'Nouveau groupe' : 'Nouvelle classe'}`;
  const create = () => setTask({ kind: 'create' });

  function showSaved(saved: SchoolClass) {
    setTask(null);
    setChosenYear(saved.schoolYear);
    toast.success(`${saved.name} : c’est enregistré.`);
  }

  return (
    <>
      <ResourceListPage
        title={terms.classes}
        description={`Les ${terms.classes.toLowerCase()} de l’établissement, année par année.`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            {classes.length > 0 && (
              <YearSelect
                years={yearsOf(classes, currentYear)}
                value={year}
                onChange={setChosenYear}
              />
            )}
            {isAdmin && <Button onClick={create}>{newClass}</Button>}
          </div>
        }
        isLoading={isLoading}
        isError={isError}
        isEmpty={shown.length === 0}
        onRetry={refetch}
        errorMessage={`Impossible de charger les ${terms.classes.toLowerCase()}.`}
        emptyTitle={`${terms.isKindergarten ? 'Aucun groupe' : 'Aucune classe'} en ${year}`}
        emptyDescription={
          isAdmin
            ? `Créez ${terms.isKindergarten ? 'un groupe' : 'une classe'} pour y inscrire des ${terms.students.toLowerCase()}.`
            : undefined
        }
        emptyAction={isAdmin ? { label: newClass, onClick: create } : undefined}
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
  const terms = useSchoolTerms();
  const { id, name, level, studentCount = 0 } = schoolClass;
  return (
    <li className="flex items-center justify-between gap-4 px-4 py-3 transition hover:bg-muted/40">
      <Link href={`/classes/${id}` as Route} className="min-w-0 flex-1 py-1">
        <p className="text-sm font-medium">{name}</p>
        <p className="mt-1 text-xs text-muted-foreground">
          {terms.level} {level} · {countStudents(studentCount, terms)}
        </p>
      </Link>
      {onTask && (
        <div className="flex shrink-0 items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            aria-label={`Modifier ${name}`}
            onClick={() => onTask('edit')}
          >
            Modifier
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="text-destructive hover:text-destructive"
            aria-label={`Supprimer ${name}`}
            onClick={() => onTask('delete')}
          >
            Supprimer
          </Button>
        </div>
      )}
    </li>
  );
}

function DeleteClass({ schoolClass, onClose }: { schoolClass: SchoolClass; onClose: () => void }) {
  const errorText = useErrorMessage();
  const toast = useToast();
  const { isKindergarten } = useSchoolTerms();
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();

  const remove = useMutation({
    mutationFn: () => deleteClass(requireToken(accessToken), schoolClass.id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['classes'] });
      toast.success(`${schoolClass.name} : c’est supprimé.`);
    },
    onError: (error) => toast.error(errorText(error)),
    // A toast stays under an open dialog: the reason of a refusal would not be seen.
    onSettled: onClose,
  });

  return (
    <ConfirmDialog
      open
      title={`Supprimer ${schoolClass.name} ?`}
      description={`${isKindergarten ? 'Le groupe disparaît' : 'La classe disparaît'} avec son emploi du temps et ses affectations. Son nom redevient disponible.`}
      confirmLabel="Supprimer"
      destructive
      loading={remove.isPending}
      onConfirm={() => remove.mutate()}
      onCancel={onClose}
    />
  );
}
