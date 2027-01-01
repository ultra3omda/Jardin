'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { ConfirmAction } from '@/components/crud/confirm-action';
import { SearchableList } from '@/components/crud/searchable-list';
import { Button } from '@/components/ui/button';
import { Td, Tr } from '@/components/ui/data-table';
import { cancelLeave, HR_KEY, listLeaves, type LeaveRequest } from '@/lib/api/hr';
import { usePagedList } from '@/lib/hooks/use-paged-list';
import { useFormats } from '@/lib/i18n/use-formats';

import { LEAVE_TYPES, nameOf } from './labels';
import { useLeaveBalance } from './leave-balance';
import { useBalanceText, useDaysOff, useLeaveDates } from './leave-text';
import { Remark } from './remark';
import { RequestLeave } from './request-leave';
import { StaffTable, TALL_ROW, type StaffColumn } from './staff-table';
import { LeaveChip } from './status-chips';

/** An employee follows their leave: the API only answers them about themselves. */
export function MyLeaves() {
  const t = useTranslations('hr');
  const tFields = useTranslations('fields');
  const tCommon = useTranslations('common');
  const list = usePagedList([...HR_KEY, 'leaves', 'mine'], listLeaves);
  const { balance } = useLeaveBalance();
  const balanceText = useBalanceText();
  const daysLeft = balance ? balanceText(balance) : '';
  const [isRequesting, setRequesting] = useState(false);
  const [takenBack, setTakenBack] = useState<LeaveRequest | null>(null);
  const request = { label: t('leave.ask'), onClick: () => setRequesting(true) };
  const columns: StaffColumn[] = [
    tFields('type'),
    t('leave.dates'),
    { name: t('leave.days'), isNumber: true },
    tFields('status'),
    { name: tCommon('actions'), isActions: true },
  ];

  return (
    <>
      <SearchableList
        title={t('own.leave.title')}
        description={t('own.leave.intro')}
        action={<Button onClick={request.onClick}>{request.label}</Button>}
        list={list}
        counted={(count) => t('leave.count', { count })}
        errorMessage={t('own.leave.notLoaded')}
        emptyTitle={t('leave.none')}
        emptyDescription={`${t('own.leave.noneText')} ${daysLeft}`}
        // The head holds the button that fills the list and nothing that must stay.
        hidesActionWhenEmpty
        emptyAction={request}
        skeletonCols={columns.length}
      >
        <p className="mb-3 text-sm tabular-nums text-muted-foreground">{daysLeft}</p>
        <StaffTable label={t('own.leave.title')} columns={columns}>
          {list.items.map((leave) => (
            <MyLeaveRow key={leave.id} leave={leave} onTakeBack={setTakenBack} />
          ))}
        </StaffTable>
      </SearchableList>
      {isRequesting && <RequestLeave onClose={() => setRequesting(false)} />}
      {takenBack && <TakeBack leave={takenBack} onClose={() => setTakenBack(null)} />}
    </>
  );
}

function TakeBack({ leave, onClose }: { leave: LeaveRequest; onClose: () => void }) {
  const t = useTranslations('hr');
  const tCommon = useTranslations('common');
  const daysOff = useDaysOff();
  return (
    <ConfirmAction
      title={t('leave.cancelRequestQuestion')}
      description={t('own.leave.cancelText', { days: daysOff(leave) })}
      confirmLabel={t('leave.cancelRequest')}
      cancelLabel={tCommon('back')}
      destructive
      action={(token) => cancelLeave(token, leave.id)}
      refresh={HR_KEY}
      done={t('leave.requestCancelled')}
      onClose={onClose}
    />
  );
}

interface RowProps {
  leave: LeaveRequest;
  onTakeBack: (leave: LeaveRequest) => void;
}

function MyLeaveRow({ leave, onTakeBack }: RowProps) {
  const t = useTranslations('hr');
  const tCommon = useTranslations('common');
  const { number } = useFormats();
  const daysOff = useDaysOff();
  const leaveDates = useLeaveDates();
  const { type, status, days, reason, reviewNote } = leave;
  const cancel = t('leave.cancelRequest');
  return (
    <Tr className={TALL_ROW}>
      <Td className="whitespace-nowrap font-medium text-foreground">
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
      <Td>
        {status === 'PENDING' && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label={tCommon('labelled', { label: cancel, value: daysOff(leave) })}
            onClick={() => onTakeBack(leave)}
          >
            {cancel}
          </Button>
        )}
      </Td>
    </Tr>
  );
}
