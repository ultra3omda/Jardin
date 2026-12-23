'use client';

import { useState } from 'react';

import { ConfirmAction } from '@/components/crud/confirm-action';
import { Button } from '@/components/ui/button';
import { ErrorRetry } from '@/components/ui/error-retry';
import {
  listPromotions,
  undoPromotion,
  type PastPromotion,
  type PromotionUndone,
} from '@/lib/api/class-promotion';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useResource } from '@/lib/hooks/use-resource';
import { countStudents } from '@/lib/school/count-students';
import { useSchoolTerms, type SchoolTerms } from '@/lib/school/use-school-terms';
import { formatEventDay } from '@/lib/ui/format-day';

/** The promotions already done, and how to take the pupils back where they were. */
export function PromotionHistory({ onUndone }: { onUndone: () => void }) {
  const terms = useSchoolTerms();
  const students = terms.students.toLowerCase();
  const [undoing, setUndoing] = useState<PastPromotion | null>(null);
  const { data, isError, refetch } = useResource(['class-promotion', 'history'], listPromotions);

  if (isError) {
    return (
      <ErrorRetry message="Impossible de charger les passages précédents." onRetry={refetch} />
    );
  }
  if (!data?.length) return null;
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">Passages précédents</h2>
      <ul aria-label="Passages précédents" className="divide-y rounded-lg border bg-card">
        {data.map((promotion) => (
          <Past key={promotion.id} promotion={promotion} onUndo={() => setUndoing(promotion)} />
        ))}
      </ul>
      {undoing && (
        <ConfirmAction
          title="Annuler ce passage de classe ?"
          description={`Les ${students} passés de ${undoing.fromYear} à ${undoing.toYear} retournent dans leur ancienne classe, et ceux qui étaient sortis reviennent. Ceux qui ont changé de classe depuis ne bougent pas.`}
          confirmLabel="Annuler ce passage"
          cancelLabel="Garder"
          destructive
          action={async (token) => {
            const answer = await undoPromotion(token, undoing.id);
            onUndone();
            return answer;
          }}
          refresh={['class-promotion', 'classes', 'students', 'student']}
          done={(answer) => sumUp(answer, terms)}
          onClose={() => setUndoing(null)}
        />
      )}
    </section>
  );
}

function sumUp({ restored, left }: PromotionUndone, terms: SchoolTerms): string {
  const back = `${countStudents(restored, terms)} de retour dans l’ancienne classe.`;
  if (left === 0) return back;
  return `${back} ${left} ${left > 1 ? 'ont' : 'a'} changé depuis, sans bouger.`;
}

function Past({ promotion, onUndo }: { promotion: PastPromotion; onUndo: () => void }) {
  const terms = useSchoolTerms();
  const timezone = useAuthStore((s) => s.tenant?.timezone);
  const { fromYear, toYear, studentCount, executedAt, executedBy, undoneAt, canBeUndone } =
    promotion;
  const author = executedBy && `par ${executedBy.firstName} ${executedBy.lastName}`;

  return (
    <li className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
      <div>
        <p className="font-medium">
          De {fromYear} à {toYear}
        </p>
        <p className="text-muted-foreground">
          {[
            countStudents(studentCount, terms),
            `le ${formatEventDay(executedAt, timezone)}`,
            author,
          ]
            .filter(Boolean)
            .join(', ')}
        </p>
      </div>
      {canBeUndone ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label={`Annuler ce passage, de ${fromYear} à ${toYear}`}
          onClick={onUndo}
        >
          Annuler ce passage
        </Button>
      ) : (
        <p className="text-muted-foreground">
          {undoneAt
            ? `Annulé le ${formatEventDay(undoneAt, timezone)}`
            : 'Trop ancien pour être annulé'}
        </p>
      )}
    </li>
  );
}
