'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { FilterSelect } from '@/components/crud/filter-select';
import { SearchableList } from '@/components/crud/searchable-list';
import { Button } from '@/components/ui/button';
import { Td, Tr } from '@/components/ui/data-table';
import { HR_KEY, listLeaves, type LeaveRequest, type LeaveStatus } from '@/lib/api/hr';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { usePagedList } from '@/lib/hooks/use-paged-list';
import { useFormats } from '@/lib/i18n/use-formats';

import { EmployeeName } from './employee-name';
import { LEAVE_STATUSES, LEAVE_TYPES, nameOf, namesOf } from './labels';
import { LeaveQuestions, type LeaveQuestion } from './leave-questions';
import { useLeaveDates } from './leave-text';
import { Remark } from './remark';
import { RequestLeaveForStaff } from './request-leave';
import { StaffTable, TALL_ROW, type StaffColumn } from './staff-table';
import { LeaveChip } from './status-chips';

/** The leave of all the staff, answered by the direction. */
export function LeavesSection() {
  const t = useTranslations('hr');
  const columns = useColumns();
  const [status, setStatus] = useState<LeaveStatus | ''>('');
  const list = usePagedList([...HR_KEY, 'leaves', status], (token, request) =>
    listLeaves(token, { ...request, status: status || undefined }),
  );
  const [question, setQuestion] = useState<LeaveQuestion | null>(null);
  const [isRequesting, setRequesting] = useState(false);
  const request = { label: t('leave.ask'), onClick: () => setRequesting(true) };
  const statusName = status && nameOf(LEAVE_STATUSES, status, t);

  return (
    <>
      <SearchableList
        title={t('leave.title')}
        description={t('leave.intro')}
        action={
          <>
            <StatusFilter
              value={status}
              onChange={(wanted) => {
                setStatus(wanted);
                list.onPage(1);
              }}
            />
            <Button onClick={request.onClick}>{request.label}</Button>
          </>
        }
        list={list}
        counted={(count) => t('leave.count', { count })}
        searchLabel={t('searchEmployee')}
        errorMessage={t('leave.notLoaded')}
        emptyTitle={status ? t('leave.noneWith', { status: statusName }) : t('leave.none')}
        emptyDescription={t(status ? 'leave.noneWithText' : 'leave.noneText')}
        emptyAction={status ? undefined : request}
        skeletonCols={columns.length}
      >
        <StaffTable label={t('leave.title')} columns={columns}>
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

function useColumns(): StaffColumn[] {
  const t = useTranslations('hr');
  const tFields = useTranslations('fields');
  const tCommon = useTranslations('common');
  return [
    t('employee'),
    tFields('type'),
    t('leave.dates'),
    { name: t('leave.days'), isNumber: true },
    tFields('status'),
    { name: tCommon('actions'), isActions: true },
  ];
}

interface StatusFilterProps {
  value: LeaveStatus | '';
  onChange: (status: LeaveStatus | '') => void;
}

function StatusFilter(props: StatusFilterProps) {
  const t = useTranslations('hr');
  const tFields = useTranslations('fields');
  return (
    <FilterSelect
      label={tFields('status')}
      all={tFields('allStatuses')}
      options={namesOf(LEAVE_STATUSES, t)}
      {...props}
    />
  );
}

interface RowProps {
  leave: LeaveRequest;
  onAsk: (question: LeaveQuestion) => void;
}

function LeaveRow({ leave, onAsk }: RowProps) {
  const t = useTranslations('hr');
  const { number } = useFormats();
  const leaveDates = useLeaveDates();
  const { type, status, days, reason, reviewNote } = leave;
  return (
    <Tr className={TALL_ROW}>
      <Td className="whitespace-nowrap font-medium text-foreground">
        <EmployeeName of={leave} />
      </Td>
      <Td>
        {nameOf(LEAVE_TYPES, type, t)}
        <Remark text={reason} />
      </Td>
      <Td className="tabular-nums text-muted-foreground first-letter:capitalize">
        {leaveDates(leave)}
      </Td>
      <Td isNumber>{number(days)}</Td>
      <Td>
        <LeaveChip status={status} />
        <Remark text={reviewNote} />
      </Td>
      {/* Room for two buttons side by side: the third goes under them, not the dates. */}
      <Td className="min-w-[13.5rem]">
        <LeaveActions leave={leave} onAsk={onAsk} />
      </Td>
    </Tr>
  );
}

const ACTIONS = {
  approve: 'leave.approve',
  refuse: 'leave.refuse',
  cancel: 'leave.cancel',
} as const satisfies Record<LeaveQuestion['kind'], string>;

/** Once refused or cancelled, nothing is left to decide. */
const POSSIBLE: Partial<Record<LeaveStatus, LeaveQuestion['kind'][]>> = {
  PENDING: ['approve', 'refuse', 'cancel'],
  APPROVED: ['cancel'],
};

function LeaveActions({ leave, onAsk }: RowProps) {
  const t = useTranslations('hr');
  const tCommon = useTranslations('common');
  const isMine = useAuthStore((s) => s.user?.id) === leave.userId;
  const possible = POSSIBLE[leave.status]?.filter((kind) => !isMine || kind === 'cancel') ?? [];
  return (
    <>
      <div className="flex flex-wrap justify-end gap-2">
        {possible.map((kind) => (
          <Button
            key={kind}
            type="button"
            variant="outline"
            size="sm"
            aria-label={tCommon('labelled', {
              label: t(ACTIONS[kind]),
              value: leave.employeeName,
            })}
            onClick={() => onAsk({ kind, leave })}
          >
            {t(ACTIONS[kind])}
          </Button>
        ))}
      </div>
      {isMine && leave.status === 'PENDING' && (
        <p className="mt-1 max-w-48 text-sm text-muted-foreground">{t('leave.someoneElse')}</p>
      )}
    </>
  );
}
