'use client';

import type { Route } from 'next';

import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/routing';
import type { LeftBehindPupil, PromotionResult } from '@/lib/api/class-promotion';
import type { TextsOf } from '@/lib/i18n/texts-of';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { useIsKindergarten } from '@/lib/school/use-is-kindergarten';

import { LeftBehind } from './left-behind';
import { Card } from './step-card';

/** What stays with the old classes: a promotion only moves the pupils. */
const TO_PREPARE = [
  { href: '/classes', label: 'classes' },
  { href: '/settings/grade-periods', label: 'terms' },
  { href: '/frais/affectation', label: 'fees' },
] as const;

interface Props {
  result: PromotionResult;
  /** Those the summary had announced: they still need a class. */
  leftBehind: readonly LeftBehindPupil[];
  toYear: string;
  onRestart: () => void;
}

export function PromotionDone({ result, leftBehind, toYear, onRestart }: Props) {
  const t = useSchoolTexts('promotion');
  const isKindergarten = useIsKindergarten();
  // A nursery gives no marks: it has no terms.
  const toPrepare = TO_PREPARE.filter(({ label }) => !isKindergarten || label !== 'terms');
  return (
    <Card title={t('done')} takesFocus>
      <p className="text-base text-foreground">{sumUp(result, toYear, t)}</p>
      <LeftBehind pupils={leftBehind} toYear={toYear} />
      <div className="text-sm text-foreground">
        <p>{t('stillToDo', { year: toYear })}</p>
        <ul className="mt-2 list-disc space-y-1 ps-5">
          {toPrepare.map(({ href, label }) => (
            <li key={href}>
              <Link
                href={href as Route}
                className="font-semibold text-primary underline underline-offset-2"
              >
                {t(`prepare.${label}`)}
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <Button type="button" variant="outline" onClick={onRestart}>
        {t('again')}
      </Button>
    </Card>
  );
}

function sumUp(
  { promoted, graduated }: PromotionResult,
  year: string,
  t: TextsOf<'promotion'>,
): string {
  const moved = promoted - graduated;
  return [
    ...(moved > 0 ? [t('moved', { count: moved, year })] : []),
    ...(graduated > 0 ? [t('gone', { count: graduated })] : []),
    t('canUndo'),
  ].join(' ');
}
