'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';

import { commitPromotion, previewPromotion, type PromotionInput } from '@/lib/api/class-promotion';
import type { SchoolClass } from '@/lib/api/classes';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { promotionYears, yearOfThePupils } from '@/lib/school/promotion-years';
import { useCurrentSchoolYear } from '@/lib/school/use-current-school-year';

import { MappingStep } from './mapping-step';
import { PromotionDone } from './promotion-done';
import { ReviewStep } from './review-step';
import { Stepper } from './step-card';
import { YearsStep } from './years-step';

type Step = 'years' | 'mapping' | 'review' | 'done';
const STEP_ORDER: Step[] = ['years', 'mapping', 'review'];

const NOTHING_CHOSEN = { mapping: {}, exceptions: {} };

/** Moves the pupils of a year to the next one: which years, which classes, then a last check. */
export function PromotionWizard({ classes }: { classes: readonly SchoolClass[] }) {
  const currentYear = useCurrentSchoolYear();
  const years = promotionYears(classes, currentYear);
  const [step, setStep] = useState<Step>('years');
  const [choice, setChoice] = useState(() => firstChoice(classes, currentYear));
  const hasMoved = useRef(false);
  const { preview, commit, errorOf } = usePromotion();

  const goTo = (next: Step) => {
    hasMoved.current = true;
    setStep(next);
  };
  const classesOf = (year: string) => classes.filter(({ schoolYear }) => schoolYear === year);
  const targets = classesOf(choice.toYear);
  const takesFocus = hasMoved.current;

  if (step === 'done' && commit.data) {
    return (
      <PromotionDone
        result={commit.data}
        leftBehind={preview.data?.leftBehind ?? []}
        toYear={choice.toYear}
        onRestart={() => {
          setChoice(firstChoice(classes, currentYear));
          goTo('years');
        }}
      />
    );
  }
  return (
    <div className="space-y-6">
      <Stepper current={STEP_ORDER.indexOf(step)} />
      {step === 'years' && (
        <YearsStep
          choice={choice}
          years={years}
          takesFocus={takesFocus}
          // The choices already made name classes of the former years.
          onChange={(changed) => setChoice({ ...changed, ...NOTHING_CHOSEN })}
          onNext={() => goTo('mapping')}
        />
      )}
      {step === 'mapping' && (
        <MappingStep
          choice={choice}
          sources={classesOf(choice.fromYear)}
          targets={targets}
          takesFocus={takesFocus}
          isPending={preview.isPending}
          error={errorOf(preview.error)}
          onChange={(changed) => setChoice({ ...choice, ...changed })}
          onBack={() => goTo('years')}
          onNext={() => preview.mutate(choice, { onSuccess: () => goTo('review') })}
        />
      )}
      {step === 'review' && preview.data && (
        <ReviewStep
          choice={choice}
          preview={preview.data}
          targets={targets}
          takesFocus={takesFocus}
          isPending={commit.isPending}
          error={errorOf(commit.error)}
          onBack={() => {
            commit.reset();
            goTo('mapping');
          }}
          onConfirm={() => commit.mutate(choice, { onSuccess: () => goTo('done') })}
        />
      )}
    </div>
  );
}

function firstChoice(classes: readonly SchoolClass[], currentYear: string): PromotionInput {
  const years = promotionYears(classes, currentYear);
  const fromYear = yearOfThePupils(classes, currentYear);
  const toYear = years.find((year) => year > fromYear);
  // Everybody is already in the last year on offer: show the one that led there.
  if (!toYear) return { fromYear: years.at(-2)!, toYear: fromYear, ...NOTHING_CHOSEN };
  return { fromYear, toYear, ...NOTHING_CHOSEN };
}

function usePromotion() {
  const errorText = useErrorMessage();
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const preview = useMutation({
    mutationFn: (input: PromotionInput) => previewPromotion(requireToken(accessToken), input),
  });
  const commit = useMutation({
    mutationFn: (input: PromotionInput) => commitPromotion(requireToken(accessToken), input),
    onSuccess: () =>
      ['class-promotion', 'classes', 'students', 'student'].forEach(
        (kind) => void queryClient.invalidateQueries({ queryKey: [kind] }),
      ),
  });
  return { preview, commit, errorOf: (error: unknown) => (error ? errorText(error) : undefined) };
}
