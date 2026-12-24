'use client';

import { useState } from 'react';

import { ConfirmAction } from '@/components/crud/confirm-action';
import { SearchableList } from '@/components/crud/searchable-list';
import { Button } from '@/components/ui/button';
import { cancelLeave, HR_KEY, listLeaves, type LeaveRequest } from '@/lib/api/hr';
import { usePagedList } from '@/lib/hooks/use-paged-list';
import { countOf } from '@/lib/ui/count-of';

import { LEAVE_STATUSES, LEAVE_TYPE_LABELS } from './labels';
import { useLeaveBalance } from './leave-balance';
import { balanceText, leaveDays, whenOff } from './leave-text';
import { Remark } from './remark';
import { RequestLeave } from './request-leave';
import { StaffTable } from './staff-table';
import { StatusPill } from './status-pill';

const COLUMNS = ['Type', 'Dates', 'Jours', 'Statut', 'Actions'];

/** An employee follows their leave: the API only answers them about themselves. */
export function MyLeaves() {
  const list = usePagedList([...HR_KEY, 'leaves', 'mine'], listLeaves);
  const balance = useLeaveBalance();
  const daysLeft = balance ? balanceText(balance) : '';
  const [isRequesting, setRequesting] = useState(false);
  const [takenBack, setTakenBack] = useState<LeaveRequest | null>(null);
  const request = { label: 'Demander un congé', onClick: () => setRequesting(true) };

  return (
    <>
      <SearchableList
        title="Mes congés"
        description="La direction répond à vos demandes, et vous recevez une notification. Pour annuler un congé approuvé, adressez-vous à elle."
        action={<Button onClick={request.onClick}>{request.label}</Button>}
        list={list}
        counted={(count) => countOf(count, 'demande', 'demandes')}
        errorMessage="Impossible de charger vos congés."
        emptyTitle="Aucune demande"
        emptyDescription={`Vous n’avez pas encore demandé de congé. ${daysLeft}`}
        emptyAction={request}
        skeletonCols={COLUMNS.length}
      >
        <p className="mb-3 text-sm text-ink-500">{daysLeft}</p>
        <StaffTable label="Mes congés" columns={COLUMNS}>
          {list.items.map((leave) => (
            <MyLeaveRow key={leave.id} leave={leave} onTakeBack={setTakenBack} />
          ))}
        </StaffTable>
      </SearchableList>
      {isRequesting && <RequestLeave onClose={() => setRequesting(false)} />}
      {takenBack && (
        <ConfirmAction
          title="Annuler cette demande ?"
          description={`Congé demandé ${whenOff(takenBack)}. La direction n’aura plus à y répondre.`}
          confirmLabel="Annuler la demande"
          cancelLabel="Retour"
          destructive
          action={(token) => cancelLeave(token, takenBack.id)}
          refresh={HR_KEY}
          done="Demande annulée."
          onClose={() => setTakenBack(null)}
        />
      )}
    </>
  );
}

interface RowProps {
  leave: LeaveRequest;
  onTakeBack: (leave: LeaveRequest) => void;
}

function MyLeaveRow({ leave, onTakeBack }: RowProps) {
  const { type, status, days, reason, reviewNote } = leave;
  return (
    <tr className="border-b align-top last:border-0 hover:bg-slate-50">
      <td className="px-4 py-3 font-medium">
        {LEAVE_TYPE_LABELS[type]}
        <Remark text={reason} />
      </td>
      <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">{leaveDays(leave)}</td>
      <td className="px-4 py-3">{days}</td>
      <td className="px-4 py-3">
        <StatusPill {...LEAVE_STATUSES[status]} />
        <Remark text={reviewNote} />
      </td>
      <td className="px-4 py-3">
        {status === 'PENDING' && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label={`Annuler la demande ${whenOff(leave)}`}
            onClick={() => onTakeBack(leave)}
          >
            Annuler la demande
          </Button>
        )}
      </td>
    </tr>
  );
}
