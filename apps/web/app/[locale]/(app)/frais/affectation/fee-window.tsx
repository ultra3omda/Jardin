'use client';

import { useQueryClient } from '@tanstack/react-query';

import { FEE_ASSIGNMENTS_KEY, type FeeAssignment } from '@/lib/api/fees';

import { ChangeAmountWindow } from './change-amount-window';
import type { TakenBackFrom } from './left-to-invoice';
import { TakeBackDialog } from './take-back-dialog';

/** What is about to be corrected, and how. */
export interface Correction {
  action: 'change' | 'takeBack';
  assignment: FeeAssignment;
}

interface Props {
  asked: Correction | null;
  /** The lines of the list, as it has them now. */
  assignments: FeeAssignment[];
  onAsk: (asked: Correction | null) => void;
  /** What became of its invoices is said by the page. */
  onTakenBack: (outcome: TakenBackFrom) => void;
}

/**
 * The window that corrects a line of the list. It is not in that line: the list is read again
 * after a try, and may have no line left while the window still says how it ended.
 */
export function FeeWindow({ asked, assignments, onAsk, onTakenBack }: Props) {
  const client = useQueryClient();
  if (!asked) return null;
  // As the list has it now: a first try may have cancelled its invoice before it failed.
  const assignment = assignments.find(({ id }) => id === asked.assignment.id) ?? asked.assignment;
  const close = () => onAsk(null);
  if (asked.action === 'change') {
    return <ChangeAmountWindow assignment={assignment} onClose={close} />;
  }
  return (
    <TakeBackDialog
      assignment={assignment}
      onChangeInstead={() => {
        // Its invoices may have been cancelled in another tab a moment ago.
        void client.invalidateQueries({ queryKey: FEE_ASSIGNMENTS_KEY });
        onAsk({ action: 'change', assignment });
      }}
      onTakenBack={(outcome) => {
        close();
        const { id: assignmentId, feeName, studentId, studentName } = assignment;
        onTakenBack({ ...outcome, assignmentId, feeName, studentId, studentName });
      }}
      onClose={close}
    />
  );
}
