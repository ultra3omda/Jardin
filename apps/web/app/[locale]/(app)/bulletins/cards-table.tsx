'use client';

import { Button } from '@/components/ui/button';
import type { CardStatus, PupilCard } from '@/lib/api/bulletins';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { pupilName } from '@/lib/grades/pupil-name';
import { useDayOf } from '@/lib/grades/school-terms';
import { averageText } from '@/lib/grades/score-input';
import { cn } from '@/lib/utils';

const BADGE: Record<CardStatus, string> = {
  NO_GRADES: 'bg-slate-100 text-slate-700',
  READY: 'bg-ambre-100 text-ambre-700',
  ISSUED: 'bg-green-100 text-green-800',
  OUTDATED: 'bg-green-100 text-green-800',
};

interface CardActions {
  /** The direction only. */
  canIssue: boolean;
  isBusy: boolean;
  onRead: (card: PupilCard) => void;
  onIssue: (card: PupilCard) => void;
}

export function CardsTable({
  pupils,
  ...actions
}: CardActions & { pupils: PupilCard[] }): JSX.Element {
  return (
    <div className="overflow-x-auto rounded-xl border bg-white shadow-sm">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b bg-slate-50 text-xs font-semibold uppercase tracking-wide text-navy-700">
            {['Élève', 'Moyenne', 'Bulletin', 'Actions'].map((column) => (
              <th key={column} scope="col" className="px-4 py-3 text-start">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {pupils.map((card) => (
            <CardRow key={card.studentId} card={card} {...actions} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CardRow({
  card,
  canIssue,
  isBusy,
  onRead,
  onIssue,
}: CardActions & { card: PupilCard }): JSX.Element {
  const isOfficeStaff = useAuthStore((s) => s.user?.role) === 'STAFF';
  const name = pupilName(card);
  const canRead = card.generatedAt !== null || (card.status === 'READY' && !isOfficeStaff);
  return (
    <tr className="border-b last:border-0 hover:bg-slate-50">
      <th scope="row" className="px-4 py-3 text-start font-medium">
        {name}
      </th>
      <td className="px-4 py-3">{averageText(card.average)}</td>
      <td className="px-4 py-3">
        <Standing card={card} />
      </td>
      <td className="px-4 py-2">
        <div className="flex gap-1">
          {canRead && (
            <Button
              variant="ghost"
              size="sm"
              disabled={isBusy}
              aria-label={`${card.generatedAt ? 'Télécharger le bulletin' : 'Aperçu du bulletin'} de ${name}`}
              onClick={() => onRead(card)}
            >
              {card.generatedAt ? 'Télécharger' : 'Aperçu'}
            </Button>
          )}
          {canIssue && (card.status === 'READY' || card.status === 'OUTDATED') && (
            <Button
              variant="ghost"
              size="sm"
              aria-label={`${card.generatedAt ? 'Générer à nouveau' : 'Générer'} le bulletin de ${name}`}
              onClick={() => onIssue(card)}
            >
              {card.generatedAt ? 'Générer à nouveau' : 'Générer'}
            </Button>
          )}
        </div>
      </td>
    </tr>
  );
}

function Standing({ card }: { card: PupilCard }): JSX.Element {
  const dayOf = useDayOf();
  const { status, generatedAt, issuedAverage } = card;
  const label =
    generatedAt !== null
      ? `Généré le ${dayOf(generatedAt)}`
      : status === 'READY'
        ? 'À générer'
        : 'Aucune note';
  return (
    <>
      <span
        className={cn(
          'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium',
          BADGE[status],
        )}
      >
        {label}
      </span>
      {status === 'OUTDATED' && (
        <span className="mt-1 block text-xs text-ambre-700">
          Notes modifiées depuis : ce bulletin indique {averageText(issuedAverage)}
        </span>
      )}
    </>
  );
}
