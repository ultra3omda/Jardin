import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Fab, Text, haptic } from '@klasso/ui-mobile';
import { ConfirmedAction } from '@/components/school-life/confirmed-action';
import { SearchableList } from '@/components/ui/searchable-list';
import { HR_KEY, cancelLeave, useLeaveBalance, useLeaves, type LeaveRequest } from '@/lib/api/hr';
import { asTitle } from '@/lib/i18n/punctuation';
import { EntryCard } from './entry-card';
import { LEAVE_STATUSES, LEAVE_TYPES, lookOf, nameOf } from './labels';
import { LeaveSheet } from './leave-sheet';
import { recorded } from './recorded';
import { Remark } from './remark';
import { balanceText, daysOff, daysOffCounted } from './texts';

/** An employee follows their leave: the API only answers them about themselves. */
export function MyLeaves() {
  const { t } = useTranslation();
  const list = useLeaves();
  const { data: balance } = useLeaveBalance();
  const [isRequesting, setRequesting] = useState(false);
  const [takenBack, setTakenBack] = useState<LeaveRequest | null>(null);

  function takeBack(leave: LeaveRequest) {
    // The request leaves the list: the hand is warned as the question opens.
    haptic('warning');
    setTakenBack(leave);
  }

  return (
    <View style={{ flex: 1 }}>
      <SearchableList
        list={list}
        counted={(count) => t('hr.leave.count', { count })}
        empty={{
          icon: 'sunny-outline',
          title: t('hr.leave.none'),
          description: t('hr.own.leave.noneText'),
        }}
        loadError={t('hr.own.leave.notLoaded')}
        renderItem={(leave) => <MyLeaveCard leave={leave} onTakeBack={() => takeBack(leave)} />}
      >
        {balance ? <Text>{balanceText(balance)}</Text> : null}
        <Text variant="hint" tone="muted">
          {t('hr.own.leave.intro')}
        </Text>
      </SearchableList>
      <Fab label={t('hr.leave.ask')} extended onPress={() => setRequesting(true)} />
      {isRequesting ? <LeaveSheet onClose={() => setRequesting(false)} /> : null}
      {takenBack ? (
        <ConfirmedAction
          title={t('hr.leave.cancelRequestQuestion')}
          message={t('hr.own.leave.cancelText', { days: daysOff(takenBack) })}
          confirmLabel={t('hr.leave.cancelRequest')}
          cancelLabel={t('common.back')}
          destructive
          act={() => recorded(cancelLeave(takenBack.id))}
          outdates={HR_KEY}
          notDone={t('hr.leave.requestNotCancelled')}
          onClose={() => setTakenBack(null)}
        />
      ) : null}
    </View>
  );
}

function MyLeaveCard({ leave, onTakeBack }: { leave: LeaveRequest; onTakeBack: () => void }) {
  const { t } = useTranslation();
  const { type, status, reason, reviewNote } = leave;
  return (
    <EntryCard
      title={nameOf(LEAVE_TYPES, type)}
      status={lookOf(LEAVE_STATUSES, 'leave', status)}
      lines={[asTitle(daysOffCounted(leave))]}
      name={daysOff(leave)}
      actions={
        status === 'PENDING'
          ? [{ label: t('hr.leave.cancelRequest'), isDestructive: true, onPress: onTakeBack }]
          : []
      }
    >
      <Remark label={t('hr.reason')} text={reason} />
      <Remark label={t('hr.leave.answer')} text={reviewNote} />
    </EntryCard>
  );
}
