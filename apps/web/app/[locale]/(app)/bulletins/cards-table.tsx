'use client';

import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import type { CardStatus, PupilCard } from '@/lib/api/bulletins';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { pupilName } from '@/lib/grades/pupil-name';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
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
  const t = useTranslations('reportCards');
  const tField = useSchoolTexts('fields');
  const tCommon = useTranslations('common');
  const columns = [tField('student'), tField('average'), t('card'), tCommon('actions')];
  return (
    <div className="overflow-x-auto rounded-xl border bg-white shadow-sm">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b bg-slate-50 text-xs font-semibold uppercase tracking-wide text-navy-700">
            {columns.map((column) => (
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
  const t = useTranslations('reportCards');
  const { average } = useFormats();
  const isOfficeStaff = useAuthStore((s) => s.user?.role) === 'STAFF';
  const name = pupilName(card);
  const isIssued = card.generatedAt !== null;
  const canRead = isIssued || (card.status === 'READY' && !isOfficeStaff);
  return (
    <tr className="border-b last:border-0 hover:bg-slate-50">
      <th scope="row" className="px-4 py-3 text-start font-medium">
        {name}
      </th>
      <td className="px-4 py-3">{average(card.average)}</td>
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
              aria-label={t(isIssued ? 'downloadOf' : 'previewOf', { name })}
              onClick={() => onRead(card)}
            >
              {t(isIssued ? 'download' : 'preview')}
            </Button>
          )}
          {canIssue && (card.status === 'READY' || card.status === 'OUTDATED') && (
            <Button
              variant="ghost"
              size="sm"
              aria-label={t(isIssued ? 'issueAgainOf' : 'issueOf', { name })}
              onClick={() => onIssue(card)}
            >
              {t(isIssued ? 'issueAgain' : 'issue')}
            </Button>
          )}
        </div>
      </td>
    </tr>
  );
}

function Standing({ card }: { card: PupilCard }): JSX.Element {
  const t = useTranslations('reportCards');
  const { average, dayOf } = useFormats();
  const { status, generatedAt, issuedAverage } = card;
  const label =
    generatedAt !== null
      ? t('issuedOn', { day: dayOf(generatedAt) })
      : t(status === 'READY' ? 'toIssue' : 'noMark');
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
          {t('outdated', { average: average(issuedAverage) })}
        </span>
      )}
    </>
  );
}
