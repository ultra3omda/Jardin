'use client';

import { whose, type StatusRole } from '@ecole-saas/shared';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { Table, TableBody, TableHead, Td, Th, Tr } from '@/components/ui/data-table';
import { StatusChip } from '@/components/ui/status-chip';
import type { CardStatus, PupilCard } from '@/lib/api/bulletins';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { pupilName } from '@/lib/grades/pupil-name';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

/**
 * What each state of a report card means (design-system/klasso/pages/notes-bulletins.md): the
 * chip takes its shape and its colour from the meaning. An issued card and one to issue again
 * no longer look the same.
 */
const MEANING: Record<CardStatus, StatusRole> = {
  NO_GRADES: 'neutral',
  READY: 'info',
  ISSUED: 'positive',
  OUTDATED: 'caution',
};

interface CardActions {
  /** The direction only. */
  canIssue: boolean;
  /** A file is being made: nothing else is asked meanwhile. */
  isBusy: boolean;
  /** Whether that file is the card of this pupil: its button turns until it is saved. */
  isReading: (card: PupilCard) => boolean;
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
  return (
    <Table label={t('title')}>
      <TableHead>
        <Th>{tField('student')}</Th>
        <Th isNumber>{tField('average')}</Th>
        <Th>{t('card')}</Th>
        <Th isActions>{tCommon('actions')}</Th>
      </TableHead>
      <TableBody>
        {pupils.map((card) => (
          <CardRow key={card.studentId} card={card} {...actions} />
        ))}
      </TableBody>
    </Table>
  );
}

function CardRow({ card, ...actions }: CardActions & { card: PupilCard }): JSX.Element {
  const { average } = useFormats();
  return (
    <Tr>
      <th
        scope="row"
        className="h-11 border-t border-hairline px-4 text-start font-medium text-foreground"
      >
        {pupilName(card)}
      </th>
      {/* A mark is written in ink, whatever it is worth. */}
      <Td isNumber className="font-semibold text-foreground">
        {average(card.average)}
      </Td>
      <Td className="py-2">
        <Standing card={card} />
      </Td>
      <Td className="py-1">
        <RowActions card={card} {...actions} />
      </Td>
    </Tr>
  );
}

function RowActions({
  card,
  canIssue,
  isBusy,
  isReading,
  onRead,
  onIssue,
}: CardActions & { card: PupilCard }): JSX.Element {
  const t = useTranslations('reportCards');
  const isOnItsWay = isReading(card);
  const isOfficeStaff = useAuthStore((s) => s.user?.role) === 'STAFF';
  const name = pupilName(card);
  const isIssued = card.generatedAt !== null;
  const canRead = isIssued || (card.status === 'READY' && !isOfficeStaff);
  return (
    <div className="flex justify-end gap-1">
      {canRead && (
        <Button
          variant="ghost"
          size="sm"
          loading={isOnItsWay}
          disabled={isBusy && !isOnItsWay}
          aria-label={t(isIssued ? 'downloadOf' : 'previewOf', whose(name))}
          onClick={() => onRead(card)}
        >
          {t(isIssued ? 'download' : 'preview')}
        </Button>
      )}
      {canIssue && (card.status === 'READY' || card.status === 'OUTDATED') && (
        <Button
          variant="ghost"
          size="sm"
          aria-label={t(isIssued ? 'issueAgainOf' : 'issueOf', whose(name))}
          onClick={() => onIssue(card)}
        >
          {t(isIssued ? 'issueAgain' : 'issue')}
        </Button>
      )}
    </div>
  );
}

/** Where the card stands: a shape and a word, the day it was issued, and what changed since. */
function Standing({ card }: { card: PupilCard }): JSX.Element {
  const t = useTranslations('reportCards');
  const { average, dayOf } = useFormats();
  const { status, generatedAt, issuedAverage } = card;
  return (
    <>
      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <StatusChip role={MEANING[status]}>{t(`status.${status}`)}</StatusChip>
        {generatedAt !== null && (
          <span className="whitespace-nowrap tabular-nums text-muted-foreground">
            {dayOf(generatedAt)}
          </span>
        )}
      </span>
      {status === 'OUTDATED' && (
        <span className="mt-1 block tabular-nums text-muted-foreground">
          {t('outdated', { average: average(issuedAverage) })}
        </span>
      )}
    </>
  );
}
