'use client';

import type { Route } from 'next';
import { useId } from 'react';

import { Select } from '@/components/ui/select';
import { Link } from '@/i18n/routing';
import type { PromotionInput, PromotionTargets } from '@/lib/api/class-promotion';
import type { SchoolClass } from '@/lib/api/classes';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

import { PupilsApart } from './pupils-apart';
import { StepCard } from './step-card';
import { TargetOptions } from './targets';

interface Props {
  choice: PromotionInput;
  /** The classes the pupils leave. */
  sources: readonly SchoolClass[];
  /** The classes they can go to. */
  targets: readonly SchoolClass[];
  takesFocus: boolean;
  isPending: boolean;
  error?: string;
  onChange: (change: Partial<Pick<PromotionInput, 'mapping' | 'exceptions'>>) => void;
  onBack: () => void;
  onNext: () => void;
}

/** Where each class goes, and the pupils who do not follow it. */
export function MappingStep(props: Props) {
  const { choice, sources, targets, takesFocus, isPending, error, onChange, onBack, onNext } =
    props;
  const t = useSchoolTexts('promotion');
  const tClasses = useSchoolTexts('classes');
  return (
    <StepCard
      title={t('mappingTitle', { from: choice.fromYear, to: choice.toYear })}
      takesFocus={takesFocus}
      onBack={onBack}
      next={{
        label: t('preview'),
        onClick: onNext,
        isRunning: isPending,
      }}
      error={error}
    >
      {sources.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {tClasses('noneIn', { year: choice.fromYear })}
        </p>
      ) : (
        <>
          <TargetsHint toYear={choice.toYear} hasTargets={targets.length > 0} />
          <ul className="divide-y divide-hairline rounded-lg border border-hairline">
            {sources.map((source) => (
              <SourceClass
                key={source.id}
                source={source}
                targets={targets}
                target={choice.mapping[source.id] ?? ''}
                onChange={(target) =>
                  onChange({ mapping: withTarget(choice.mapping, source.id, target) })
                }
              />
            ))}
          </ul>
          <PupilsApart
            sources={sources}
            targets={targets}
            exceptions={choice.exceptions}
            onChange={(id, target) =>
              onChange({ exceptions: withTarget(choice.exceptions, id, target) })
            }
          />
        </>
      )}
    </StepCard>
  );
}

/** The same choices with this one changed, or without it when there is no target. */
function withTarget(choices: PromotionTargets, id: string, target: string): PromotionTargets {
  const { [id]: _former, ...others } = choices;
  return target ? { ...others, [id]: target } : others;
}

function TargetsHint({ toYear, hasTargets }: { toYear: string; hasTargets: boolean }) {
  const t = useSchoolTexts('promotion');
  return (
    <p className="text-sm text-muted-foreground">
      {t.rich(hasTargets ? 'hint' : 'noTargetHint', {
        year: toYear,
        create: (words) => (
          <Link
            href={'/classes' as Route}
            className="font-semibold text-primary underline underline-offset-2"
          >
            {words}
          </Link>
        ),
      })}
    </p>
  );
}

interface SourceClassProps {
  source: SchoolClass;
  targets: readonly SchoolClass[];
  target: string;
  onChange: (target: string) => void;
}

function SourceClass({ source, targets, target, onChange }: SourceClassProps) {
  const id = useId();
  const t = useSchoolTexts('promotion');
  const tStudents = useSchoolTexts('students');
  const { list } = useFormats();
  return (
    <li className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <label htmlFor={id} className="text-sm">
        <span className="block text-base font-medium text-foreground">{source.name}</span>
        <span className="tabular-nums text-muted-foreground">
          {list([source.level, tStudents('count', { count: source.studentCount ?? 0 })])}
        </span>
      </label>
      <Select
        id={id}
        value={target}
        onChange={(event) => onChange(event.target.value)}
        boxClassName="sm:w-72"
      >
        <option value="">{t('ignore')}</option>
        <TargetOptions targets={targets} />
      </Select>
    </li>
  );
}
