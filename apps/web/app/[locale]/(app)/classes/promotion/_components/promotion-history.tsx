'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { ConfirmAction } from '@/components/crud/confirm-action';
import { Button } from '@/components/ui/button';
import { ErrorRetry } from '@/components/ui/error-retry';
import { StatusChip } from '@/components/ui/status-chip';
import {
  listPromotions,
  undoPromotion,
  type PastPromotion,
  type PromotionUndone,
} from '@/lib/api/class-promotion';
import { useResource } from '@/lib/hooks/use-resource';
import type { TextsOf } from '@/lib/i18n/texts-of';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

/** The promotions already done, and how to take the pupils back where they were. */
export function PromotionHistory({ onUndone }: { onUndone: () => void }) {
  const t = useSchoolTexts('promotion');
  const [undoing, setUndoing] = useState<PastPromotion | null>(null);
  const { data, isError, refetch } = useResource(['class-promotion', 'history'], listPromotions);

  if (isError) return <ErrorRetry message={t('pastNotLoaded')} onRetry={refetch} />;
  if (!data?.length) return null;
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold leading-[1.625rem] text-foreground">{t('past')}</h2>
      <ul
        aria-label={t('past')}
        className="divide-y divide-hairline rounded-lg border border-hairline bg-card"
      >
        {data.map((promotion) => (
          <Past key={promotion.id} promotion={promotion} onUndo={() => setUndoing(promotion)} />
        ))}
      </ul>
      {undoing && (
        <ConfirmAction
          title={t('undoQuestion', { from: undoing.fromYear, to: undoing.toYear })}
          description={t('undoText')}
          confirmLabel={t('undo')}
          cancelLabel={t('keep')}
          destructive
          action={async (token) => {
            const answer = await undoPromotion(token, undoing.id);
            onUndone();
            return answer;
          }}
          refresh={['class-promotion', 'classes', 'students', 'student']}
          done={(answer) => sumUp(answer, t)}
          onClose={() => setUndoing(null)}
        />
      )}
    </section>
  );
}

function sumUp({ restored, left }: PromotionUndone, t: TextsOf<'promotion'>): string {
  const back = t('back', { count: restored });
  return left === 0 ? back : `${back} ${t('stayed', { count: left })}`;
}

function Past({ promotion, onUndo }: { promotion: PastPromotion; onUndo: () => void }) {
  const t = useSchoolTexts('promotion');
  const tCommon = useTranslations('common');
  const tStudents = useSchoolTexts('students');
  const { dayOf } = useFormats();
  const { studentCount: count, executedAt, executedBy, undoneAt, canBeUndone } = promotion;
  const years = t('fromTo', { from: promotion.fromYear, to: promotion.toYear });
  const done = { students: tStudents('count', { count }), day: dayOf(executedAt) };

  return (
    <li className="flex min-h-14 flex-wrap items-center justify-between gap-3 px-4 py-2 text-sm">
      <div>
        <p className="text-base font-medium text-foreground">{years}</p>
        <p className="tabular-nums text-muted-foreground">
          {executedBy
            ? t('doneOnBy', { ...done, name: `${executedBy.firstName} ${executedBy.lastName}` })
            : t('doneOn', done)}
        </p>
      </div>
      {canBeUndone ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label={tCommon('labelled', { label: t('undo'), value: years })}
          onClick={onUndo}
        >
          {t('undo')}
        </Button>
      ) : (
        <StatusChip role="neutral" className="tabular-nums">
          {undoneAt ? t('undoneOn', { day: dayOf(undoneAt) }) : t('tooOld')}
        </StatusChip>
      )}
    </li>
  );
}
