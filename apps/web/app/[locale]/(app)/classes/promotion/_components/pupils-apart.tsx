'use client';

import { useState } from 'react';

import { FormField } from '@/components/crud/form-page';
import { ComboPicker } from '@/components/pickers/combo-picker';
import { Button } from '@/components/ui/button';
import { ErrorRetry } from '@/components/ui/error-retry';
import { GRADUATED, type PromotionTargets } from '@/lib/api/class-promotion';
import type { SchoolClass } from '@/lib/api/classes';
import { useStudentDirectory } from '@/lib/api/student-directory';
import { useSchoolTerms } from '@/lib/school/use-school-terms';

import { SELECT, TargetOptions } from './targets';

interface Props {
  sources: readonly SchoolClass[];
  targets: readonly SchoolClass[];
  exceptions: PromotionTargets;
  /** An empty target takes the pupil off the list. */
  onChange: (studentId: string, target: string) => void;
}

/** The pupils who do not go where their class goes: they repeat the year, or they leave. */
export function PupilsApart({ sources, targets, exceptions, onChange }: Props) {
  const terms = useSchoolTerms();
  const { data, isLoading, isError, refetch } = useStudentDirectory();
  const [studentId, setStudentId] = useState('');
  const [target, setTarget] = useState('');

  const sourceIds = new Set(sources.map(({ id }) => id));
  const pupils = (data ?? []).filter(
    ({ id, classId }) => classId && sourceIds.has(classId) && !(id in exceptions),
  );
  function add() {
    onChange(studentId, target);
    setStudentId('');
    setTarget('');
  }

  return (
    <div className="space-y-3 border-t pt-4">
      <div>
        <h3 className="text-sm font-semibold">{terms.students} à part</h3>
        <p className="text-sm text-muted-foreground">
          Pour un redoublement, ou un départ alors que le reste de la classe continue.
        </p>
      </div>
      <PupilsApartList
        targets={targets}
        exceptions={exceptions}
        onRemove={(id) => onChange(id, '')}
      />
      {isError ? (
        <ErrorRetry
          message={`Impossible de charger les ${terms.students.toLowerCase()}.`}
          onRetry={refetch}
        />
      ) : (
        <div className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
          <FormField label={`${terms.student} à part`}>
            <ComboPicker
              value={studentId}
              onChange={setStudentId}
              placeholder="Rechercher par nom…"
              emptyText={isLoading ? 'Chargement…' : 'Aucun résultat.'}
              options={pupils.map(({ id, firstName, lastName, className }) => ({
                value: id,
                label: `${firstName} ${lastName}`,
                hint: className ?? undefined,
              }))}
            />
          </FormField>
          <FormField label="Sa classe d’arrivée">
            <select
              className={SELECT}
              value={target}
              onChange={(event) => setTarget(event.target.value)}
            >
              <option value="">Choisir…</option>
              <TargetOptions targets={targets} />
            </select>
          </FormField>
          <Button
            type="button"
            variant="outline"
            className="h-10"
            disabled={!studentId || !target}
            onClick={add}
          >
            Ajouter
          </Button>
        </div>
      )}
    </div>
  );
}

interface ListProps extends Pick<Props, 'targets' | 'exceptions'> {
  /** Left out where the choices are only recalled. */
  onRemove?: (studentId: string) => void;
}

export function PupilsApartList({ targets, exceptions, onRemove }: ListProps) {
  const { data } = useStudentDirectory();
  const chosen = Object.entries(exceptions).map(([id, target]) => {
    const pupil = data?.find((entry) => entry.id === id);
    const name = pupil ? `${pupil.firstName} ${pupil.lastName}` : '…';
    const className = targets.find((one) => one.id === target)?.name;
    return { id, name, goes: target === GRADUATED ? 'quitte l’école' : `passe en ${className}` };
  });

  if (chosen.length === 0) return null;
  return (
    <ul className="divide-y rounded-md border text-sm">
      {chosen.map(({ id, name, goes }) => (
        <li key={id} className="flex items-center justify-between gap-3 px-3 py-2">
          <span>
            {name} {goes}
          </span>
          {onRemove && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-label={`Retirer ${name}`}
              onClick={() => onRemove(id)}
            >
              Retirer
            </Button>
          )}
        </li>
      ))}
    </ul>
  );
}
