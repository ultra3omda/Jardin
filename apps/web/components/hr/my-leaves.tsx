'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { ConfirmAction } from '@/components/crud/confirm-action';
import { SearchableList } from '@/components/crud/searchable-list';
import { Button } from '@/components/ui/button';
import { cancelLeave, HR_KEY, listLeaves, type LeaveRequest } from '@/lib/api/hr';
import { usePagedList } from '@/lib/hooks/use-paged-list';
import { useFormats } from '@/lib/i18n/use-formats';

import { LEAVE_STATUSES, LEAVE_TONES, LEAVE_TYPES, nameOf } from './labels';
import { useLeaveBalance } from './leave-balance';
import { useBalanceText, useDaysOff, useLeaveDates } from './leave-text';
import { Remark } from './remark';
import { RequestLeave } from './request-leave';
import { StaffTable } from './staff-table';
import { StatusPill } from './status-pill';

/** An employee follows their leave: the API only answers them about themselves. */
export function MyLeaves() {
  const t = useTranslations('hr');
  const tFields = useTranslations('fields');
  const tCommon = useTranslations('common');
  const list = usePagedList([...HR_KEY, 'leaves', 'mine'], listLeaves);
  const balance = useLeaveBalance();
  const balanceText = useBalanceText();
  const daysLeft = balance ? balanceText(balance) : '';
  const [isRequesting, setRequesting] = useState(false);
  const [takenBack, setTakenBack] = useState<LeaveRequest | null>(null);
  const request = { label: t('leave.ask'), onClick: () => setRequesting(true) };
  const columns = [
    tFields('type'),
    t('leave.dates'),
    t('leave.days'),
    tFields('status'),
    tCommon('actions'),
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
        emptyAction={request}
        skeletonCols={columns.length}
      >
        <p className="mb-3 text-sm text-ink-500">{daysLeft}</p>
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
    <tr className="border-b align-top last:border-0 hover:bg-slate-50">
      <td className="px-4 py-3 font-medium">
        {nameOf(LEAVE_TYPES, type, t)}
        <Remark text={reason} />
      </td>
      <td className="px-4 py-3 text-muted-foreground first-letter:uppercase">
        {leaveDates(leave)}
      </td>
      <td className="px-4 py-3">{number(days)}</td>
      <td className="px-4 py-3">
        <StatusPill label={nameOf(LEAVE_STATUSES, status, t)} tone={LEAVE_TONES[status]} />
        <Remark text={reviewNote} />
      </td>
      <td className="px-4 py-3">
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
      </td>
    </tr>
  );
}
