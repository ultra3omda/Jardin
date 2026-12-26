'use client';

import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef } from 'react';

import { Link } from '@/i18n/routing';
import type { FeeTakenBack } from '@/lib/api/fees';
import { withQuery } from '@/lib/api/query-string';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

/** What became of the invoices of a fee. */
export interface Outcome extends Omit<FeeTakenBack, 'lateToInvoice'> {
  /** Null when nobody said which part of it is past due. */
  lateToInvoice: number | null;
}

export interface TakenBackFrom extends Outcome {
  assignmentId: string;
  feeName: string;
  studentId: string;
  studentName: string;
}

interface Props {
  outcome: TakenBackFrom;
  onClose: () => void;
}

/**
 * What the invoices that went with a fee asked for besides, and the way to invoice it again:
 * nobody is asked for it until then, so it stays on the page until it is closed.
 */
export function LeftToInvoice({ outcome, onClose }: Props) {
  const t = useSchoolTexts('fees');
  const tCommon = useTranslations('common');
  const { money } = useFormats();
  const box = useRef<HTMLDivElement>(null);
  const { studentId, invoices: count, leftToInvoice, lateToInvoice } = outcome;
  // The button that led here went with its line: the focus goes to its answer.
  useEffect(() => box.current?.focus(), []);
  // What is late is what that page opens on.
  const unpaid = (when?: 'upcoming') => withQuery('/frais/impayes', { student: studentId, when });
  return (
    <div
      ref={box}
      role="status"
      aria-label={t('takeBack.result')}
      tabIndex={-1}
      className="flex items-start justify-between gap-3 rounded-lg border bg-card px-4 py-3 text-sm outline-none"
    >
      <div className="min-w-0 space-y-1">
        <p>
          {t('takeBack.leftToInvoice', {
            count,
            fee: outcome.feeName,
            name: outcome.studentName,
            amount: money(leftToInvoice),
          })}
        </p>
        <p className="flex flex-wrap gap-x-4 gap-y-1">
          {lateToInvoice !== 0 && (
            <Link href={unpaid()} className="font-medium underline">
              {t('takeBack.seeLate')}
            </Link>
          )}
          {lateToInvoice !== leftToInvoice && (
            <Link href={unpaid('upcoming')} className="font-medium underline">
              {t('takeBack.seeUpcoming')}
            </Link>
          )}
        </p>
      </div>
      <button
        type="button"
        aria-label={tCommon('closeMessage')}
        onClick={onClose}
        className="-my-1.5 -me-2 shrink-0 rounded-md p-1.5 hover:bg-muted"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
