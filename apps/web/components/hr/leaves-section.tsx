'use client';

import { useState } from 'react';

import { FilterSelect } from '@/components/crud/filter-select';
import { SearchableList } from '@/components/crud/searchable-list';
import { Button } from '@/components/ui/button';
import { HR_KEY, listLeaves, type LeaveRequest, type LeaveStatus } from '@/lib/api/hr';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { usePagedList } from '@/lib/hooks/use-paged-list';
import { ofPerson } from '@/lib/ui/of-person';
import { countOf } from '@/lib/ui/count-of';

import { EmployeeName } from './employee-name';
import { LEAVE_STATUSES, LEAVE_TYPE_LABELS } from './labels';
import { LeaveQuestions, type LeaveQuestion } from './leave-questions';
import { leaveDays } from './leave-text';
import { Remark } from './remark';
import { RequestLeaveForStaff } from './request-leave';
import { StaffTable } from './staff-table';
import { StatusPill } from './status-pill';

const COLUMNS = ['Employé', 'Type', 'Dates', 'Jours', 'Statut', 'Actions'];

const STATUS_OPTIONS = Object.fromEntries(
  Object.entries(LEAVE_STATUSES).map(([status, { label }]) => [status, label]),
) as Record<LeaveStatus, string>;

const NOTHING_YET = {
  emptyTitle: 'Aucune demande',
  emptyDescription:
    'Les employés font leur demande depuis « Mon dossier ». Vous pouvez aussi l’écrire pour eux.',
};

const noneWith = (status: string) => ({
  emptyTitle: `Aucune demande avec le statut « ${status} »`,
  emptyDescription: 'Choisissez un autre statut pour voir les autres demandes.',
});

/** The leave of all the staff, answered by the direction. */
export function LeavesSection() {
  const [status, setStatus] = useState<LeaveStatus | ''>('');
  const list = usePagedList([...HR_KEY, 'leaves', status], (token, request) =>
    listLeaves(token, { ...request, status: status || undefined }),
  );
  const [question, setQuestion] = useState<LeaveQuestion | null>(null);
  const [isRequesting, setRequesting] = useState(false);
  const request = { label: 'Demander un congé', onClick: () => setRequesting(true) };

  return (
    <>
      <SearchableList
        title="Congés"
        description="Les demandes du personnel, et vos réponses."
        action={
          <>
            <FilterSelect
              label="Statut"
              value={status}
              all="Tous les statuts"
              options={STATUS_OPTIONS}
              onChange={(wanted) => {
                setStatus(wanted);
                list.onPage(1);
              }}
            />
            <Button onClick={request.onClick}>{request.label}</Button>
          </>
        }
        list={list}
        counted={(count) => countOf(count, 'demande', 'demandes')}
        searchLabel="Rechercher un employé"
        errorMessage="Impossible de charger les congés."
        {...(status ? noneWith(LEAVE_STATUSES[status].label) : NOTHING_YET)}
        emptyAction={status ? undefined : request}
        skeletonCols={COLUMNS.length}
      >
        <StaffTable label="Congés" columns={COLUMNS}>
          {list.items.map((leave) => (
            <LeaveRow key={leave.id} leave={leave} onAsk={setQuestion} />
          ))}
        </StaffTable>
      </SearchableList>
      {isRequesting && <RequestLeaveForStaff onClose={() => setRequesting(false)} />}
      {question && <LeaveQuestions question={question} onClose={() => setQuestion(null)} />}
    </>
  );
}

interface RowProps {
  leave: LeaveRequest;
  onAsk: (question: LeaveQuestion) => void;
}

function LeaveRow({ leave, onAsk }: RowProps) {
  const { type, status, days, reason, reviewNote } = leave;
  return (
    <tr className="border-b align-top last:border-0 hover:bg-slate-50">
      <td className="px-4 py-3 font-medium">
        <EmployeeName of={leave} />
      </td>
      <td className="px-4 py-3">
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
        <LeaveActions leave={leave} onAsk={onAsk} />
      </td>
    </tr>
  );
}

const ACTIONS = {
  approve: 'Approuver',
  refuse: 'Refuser',
  cancel: 'Annuler',
} as const;
type Action = keyof typeof ACTIONS;

/** Once refused or cancelled, nothing is left to decide. */
const POSSIBLE: Record<LeaveStatus, Action[]> = {
  PENDING: ['approve', 'refuse', 'cancel'],
  APPROVED: ['cancel'],
  REJECTED: [],
  CANCELLED: [],
};

function LeaveActions({ leave, onAsk }: RowProps) {
  const isMine = useAuthStore((s) => s.user?.id) === leave.userId;
  const possible = POSSIBLE[leave.status].filter((kind) => !isMine || kind === 'cancel');
  return (
    <>
      <div className="flex flex-wrap gap-2">
        {possible.map((kind) => (
          <Button
            key={kind}
            type="button"
            variant="outline"
            size="sm"
            aria-label={`${ACTIONS[kind]} le congé ${ofPerson(leave.employeeName)}`}
            onClick={() => onAsk({ kind, leave })}
          >
            {ACTIONS[kind]}
          </Button>
        ))}
      </div>
      {isMine && leave.status === 'PENDING' && (
        <p className="mt-1 max-w-48 text-xs text-muted-foreground">
          Une autre personne de la direction doit y répondre.
        </p>
      )}
    </>
  );
}
