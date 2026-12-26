import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Fab, Picker, Text, haptic } from '@klasso/ui-mobile';
import { SearchableList } from '@/components/ui/searchable-list';
import { useLeaves, type LeaveRequest, type LeaveStatus } from '@/lib/api/hr';
import { useAuthStore } from '@/lib/auth/store';
import { listOf } from '@/lib/i18n/punctuation';
import { EntryCard } from './entry-card';
import { LEAVE_STATUSES, LEAVE_TYPES, lookOf, nameOf, namesOf, optionsOf } from './labels';
import { LeaveQuestions, type LeaveDecision, type LeaveQuestion } from './leave-questions';
import { LeaveSheetForStaff } from './leave-sheet';
import { Remark } from './remark';
import { daysOff, daysOffCounted, whoseEntry } from './texts';

const ANY_STATUS = '';

/** The leave of all the staff, answered by the direction. */
export function LeavesTab() {
  const { t } = useTranslation();
  const [status, setStatus] = useState<LeaveStatus | ''>(ANY_STATUS);
  const list = useLeaves(status || undefined);
  const [isRequesting, setRequesting] = useState(false);
  const [question, setQuestion] = useState<LeaveQuestion | null>(null);

  function ask(asked: LeaveQuestion) {
    // A request that is taken back leaves the list: the hand is warned as the question opens.
    if (asked.decision === 'cancel') haptic('warning');
    setQuestion(asked);
  }

  return (
    <View style={{ flex: 1 }}>
      <SearchableList
        list={list}
        counted={(count) => t('hr.leave.count', { count })}
        searchLabel={t('hr.searchEmployee')}
        empty={{
          icon: 'sunny-outline',
          title: status
            ? t('hr.leave.noneWith', { status: nameOf(LEAVE_STATUSES, status) })
            : t('hr.leave.none'),
          description: t(status ? 'hr.leave.noneWithText' : 'hr.leave.noneText'),
        }}
        loadError={t('hr.leave.notLoaded')}
        renderItem={(leave) => (
          <LeaveCard leave={leave} onDecide={(decision) => ask({ decision, leave })} />
        )}
      >
        <Picker
          label={t('hr.status')}
          value={status}
          onChange={(chosen) => setStatus(chosen as LeaveStatus | '')}
          options={optionsOf({
            [ANY_STATUS]: t('hr.allStatuses'),
            ...namesOf(LEAVE_STATUSES),
          })}
        />
      </SearchableList>
      <Fab label={t('hr.leave.ask')} extended onPress={() => setRequesting(true)} />
      {isRequesting ? <LeaveSheetForStaff onClose={() => setRequesting(false)} /> : null}
      {question ? <LeaveQuestions question={question} onClose={() => setQuestion(null)} /> : null}
    </View>
  );
}

const DECISIONS = {
  approve: 'hr.leave.approve',
  refuse: 'hr.leave.refuse',
  cancel: 'hr.leave.cancel',
} as const satisfies Record<LeaveDecision, string>;

/** Once refused or cancelled, nothing is left to decide. */
const POSSIBLE: Partial<Record<LeaveStatus, LeaveDecision[]>> = {
  PENDING: ['approve', 'refuse', 'cancel'],
  APPROVED: ['cancel'],
};

interface LeaveCardProps {
  leave: LeaveRequest;
  onDecide: (decision: LeaveDecision) => void;
}

function LeaveCard({ leave, onDecide }: LeaveCardProps) {
  const { t } = useTranslation();
  const isMine = useAuthStore((s) => s.user?.id) === leave.userId;
  const { type, status, reason, reviewNote } = leave;
  const possible = POSSIBLE[status]?.filter((decision) => !isMine || decision === 'cancel');
  return (
    <EntryCard
      title={whoseEntry(leave)}
      status={lookOf(LEAVE_STATUSES, 'leave', status)}
      lines={[listOf([nameOf(LEAVE_TYPES, type), daysOffCounted(leave)])]}
      name={listOf([leave.employeeName, daysOff(leave)])}
      actions={possible?.map((decision) => ({
        label: t(DECISIONS[decision]),
        isDestructive: decision !== 'approve',
        onPress: () => onDecide(decision),
      }))}
    >
      <Remark label={t('hr.reason')} text={reason} />
      <Remark label={t('hr.leave.answer')} text={reviewNote} />
      {isMine && status === 'PENDING' ? (
        <Text variant="hint" tone="muted">
          {t('hr.leave.someoneElse')}
        </Text>
      ) : null}
    </EntryCard>
  );
}
