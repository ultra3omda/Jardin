'use client';

import { useEffect, useRef } from 'react';

import { CloseMessage } from '@/components/billing/close-message';
import { Notice } from '@/components/ui/notice';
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
  const { money } = useFormats();
  const box = useRef<HTMLDivElement>(null);
  const { studentId, invoices: count, leftToInvoice, lateToInvoice } = outcome;
  // The button that led here went with its line: the focus goes to its answer.
  useEffect(() => box.current?.focus(), []);
  // What is late is what that page opens on.
  const unpaid = (when?: 'upcoming') => withQuery('/frais/impayes', { student: studentId, when });
  return (
    // Something is left to do: it is said in the colour of what is to watch.
    <Notice
      ref={box}
      role="caution"
      announce="status"
      aria-label={t('takeBack.result')}
      tabIndex={-1}
      className="outline-none"
      action={<CloseMessage onClose={onClose} />}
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
    </Notice>
  );
}
