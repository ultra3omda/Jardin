'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { FormField } from '@/components/crud/form-page';
import { ComboPicker } from '@/components/pickers/combo-picker';
import { Button } from '@/components/ui/button';
import { ErrorRetry } from '@/components/ui/error-retry';
import { Select } from '@/components/ui/select';
import { GRADUATED, type PromotionTargets } from '@/lib/api/class-promotion';
import type { SchoolClass } from '@/lib/api/classes';
import { useStudentDirectory } from '@/lib/api/student-directory';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

import { TargetOptions } from './targets';

interface Props {
  sources: readonly SchoolClass[];
  targets: readonly SchoolClass[];
  exceptions: PromotionTargets;
  /** An empty target takes the pupil off the list. */
  onChange: (studentId: string, target: string) => void;
}

/** The pupils who do not go where their class goes: they repeat the year, or they leave. */
export function PupilsApart({ sources, targets, exceptions, onChange }: Props) {
  const t = useSchoolTexts('promotion');
  const tCommon = useTranslations('common');
  const tField = useSchoolTexts('fields');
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
    <div className="space-y-3 border-t border-hairline pt-4">
      <div>
        <h3 className="text-base font-semibold text-foreground">{t('apart')}</h3>
        <p className="text-sm text-muted-foreground">{t('apartText')}</p>
      </div>
      <PupilsApartList
        targets={targets}
        exceptions={exceptions}
        onRemove={(id) => onChange(id, '')}
      />
      {isError ? (
        <ErrorRetry message={tField('studentsNotLoaded')} onRetry={refetch} />
      ) : (
        <div className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
          <FormField label={tField('student')}>
            <ComboPicker
              value={studentId}
              onChange={setStudentId}
              placeholder={`${tField('searchStudent')}…`}
              emptyText={isLoading ? tCommon('loading') : undefined}
              options={pupils.map(({ id, firstName, lastName, className }) => ({
                value: id,
                label: `${firstName} ${lastName}`,
                hint: className ?? undefined,
              }))}
            />
          </FormField>
          <FormField label={t('to')}>
            <Select value={target} onChange={(event) => setTarget(event.target.value)}>
              <option value="">{tCommon('choose')}</option>
              <TargetOptions targets={targets} />
            </Select>
          </FormField>
          <Button type="button" variant="outline" disabled={!studentId || !target} onClick={add}>
            {tCommon('add')}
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
  const t = useTranslations('promotion');
  const tCommon = useTranslations('common');
  const { data } = useStudentDirectory();
  const chosen = Object.entries(exceptions).map(([id, target]) => {
    const pupil = data?.find((entry) => entry.id === id);
    const name = pupil ? `${pupil.firstName} ${pupil.lastName}` : '…';
    const className = targets.find((one) => one.id === target)?.name ?? '…';
    const goes = target === GRADUATED ? t('goesAway', { name }) : t('goesTo', { name, className });
    return { id, name, goes };
  });

  if (chosen.length === 0) return null;
  return (
    <ul className="divide-y divide-hairline rounded-lg border border-hairline text-sm">
      {chosen.map(({ id, name, goes }) => (
        <li
          key={id}
          className="flex min-h-11 items-center justify-between gap-3 py-1 pe-1 ps-4 text-foreground"
        >
          <span>{goes}</span>
          {onRemove && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-label={tCommon('labelled', { label: tCommon('remove'), value: name })}
              onClick={() => onRemove(id)}
            >
              {tCommon('remove')}
            </Button>
          )}
        </li>
      ))}
    </ul>
  );
}
