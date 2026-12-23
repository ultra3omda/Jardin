import type { Route } from 'next';
import { useId } from 'react';

import { Link } from '@/i18n/routing';
import type { PromotionInput, PromotionTargets } from '@/lib/api/class-promotion';
import type { SchoolClass } from '@/lib/api/classes';
import { countStudents } from '@/lib/school/count-students';
import { useSchoolTerms } from '@/lib/school/use-school-terms';

import { PupilsApart } from './pupils-apart';
import { StepCard } from './step-card';
import { SELECT, TargetOptions } from './targets';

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
  return (
    <StepCard
      title={`Correspondance des classes, de ${choice.fromYear} à ${choice.toYear}`}
      takesFocus={takesFocus}
      onBack={onBack}
      next={{
        label: isPending ? 'Prévisualisation…' : 'Prévisualiser',
        onClick: onNext,
        disabled: isPending,
      }}
      error={error}
    >
      {sources.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Aucune classe pour l’année {choice.fromYear}.
        </p>
      ) : (
        <>
          <TargetsHint toYear={choice.toYear} hasTargets={targets.length > 0} />
          <ul className="space-y-3">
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
  return (
    <p className="text-sm text-muted-foreground">
      {hasTargets
        ? `Choisissez pour chaque classe celle de ${toYear} où vont ses élèves. S’il en manque une, `
        : `Il n’y a pas encore de classe en ${toYear} : `}
      <Link href={'/classes' as Route} className="font-medium text-primary hover:underline">
        créez-la d’abord
      </Link>
      .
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
  const terms = useSchoolTerms();
  return (
    <li className="flex flex-col gap-2 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between">
      <label htmlFor={id} className="text-sm">
        <span className="block font-medium">{source.name}</span>
        <span className="text-xs text-muted-foreground">
          {source.level}, {countStudents(source.studentCount ?? 0, terms)}
        </span>
      </label>
      <select
        id={id}
        value={target}
        onChange={(event) => onChange(event.target.value)}
        className={`${SELECT} sm:w-72`}
      >
        <option value="">Ignorer cette classe</option>
        <TargetOptions targets={targets} />
      </select>
    </li>
  );
}
