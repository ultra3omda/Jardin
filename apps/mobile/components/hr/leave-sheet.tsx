import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { FormField, FormSheet, Picker, Text } from '@klasso/ui-mobile';
import { SheetFooter } from '@/components/ui/sheet-footer';
import { useLeaveBalance, type LeaveType } from '@/lib/api/hr';
import { isCalendarDay } from '@/lib/api/school-day';
import { useAuthStore } from '@/lib/auth/store';
import { DayField } from './day-field';
import { EmployeePicker } from './employee-picker';
import { LEAVE_TYPES, namesOf, optionsOf } from './labels';
import { balanceText } from './texts';
import { employeeOption, useEmployees } from './use-employees';
import { useLeaveForm } from './use-leave-form';

const MAX_REASON = 2000;

interface WhoseLeave {
  value: string;
  onChange: (userId: string) => void;
  error?: string;
}

interface LeaveSheetProps {
  onClose: () => void;
  /** Lets the direction write the request of somebody else. */
  whoseLeave?: (choice: WhoseLeave) => ReactNode;
  /** Nobody can be chosen yet: a leave sent now could be for the wrong person. */
  isWaiting?: boolean;
}

/** Asks for days off: for oneself, unless it has to be said for whom. */
export function LeaveSheet({ onClose, whoseLeave, isWaiting }: LeaveSheetProps) {
  const { t } = useTranslation();
  const asksWhom = whoseLeave !== undefined;
  const { texts, problems, sending, change, send } = useLeaveForm(onClose, { asksWhom });
  const { userId, type, startDate, endDate, reason } = texts;
  return (
    <FormSheet
      visible
      title={t('hr.leave.ask')}
      onClose={onClose}
      isBusy={sending.isPending}
      footer={
        <SheetFooter
          submitLabel={t('hr.leave.send')}
          onSubmit={send}
          onCancel={onClose}
          saving={sending}
          disabled={isWaiting}
        />
      }
    >
      {whoseLeave?.({
        value: userId,
        onChange: (chosen) => change({ userId: chosen }),
        error: problems.userId,
      })}
      <Picker
        label={t('hr.leave.type')}
        required
        value={type}
        onChange={(chosen) => change({ type: chosen as LeaveType })}
        options={optionsOf(namesOf(LEAVE_TYPES))}
      />
      {type === 'PAID' && (userId || !asksWhom) ? (
        <DaysLeft userId={userId} startDate={startDate} />
      ) : null}
      <DayField
        label={t('hr.start')}
        required
        value={startDate}
        onChangeText={(text) => change({ startDate: text })}
        error={problems.startDate}
      />
      <DayField
        label={t('hr.end')}
        required
        value={endDate}
        onChangeText={(text) => change({ endDate: text })}
        error={problems.endDate}
        hint={t('hr.leave.lastDay')}
      />
      <FormField
        label={t('hr.reason')}
        value={reason}
        onChangeText={(text) => change({ reason: text })}
        placeholder={t('fields.optional')}
        multiline
        maxLength={MAX_REASON}
      />
    </FormSheet>
  );
}

/** The paid leave of the person, in the year they ask for. Nothing while it is not known. */
function DaysLeft({ userId, startDate }: { userId: string; startDate: string }) {
  const { data: balance } = useLeaveBalance({
    userId,
    year: isCalendarDay(startDate) ? startDate.slice(0, 4) : undefined,
  });
  if (!balance) return null;
  return (
    <Text variant="hint" accessibilityLiveRegion="polite" style={{ marginBottom: 16 }}>
      {balanceText(balance)}
    </Text>
  );
}

/** The direction asks for itself, or writes the request of somebody who told them. */
export function LeaveSheetForStaff({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const employees = useEmployees();
  const me = useAuthStore((s) => s.user?.id) ?? '';
  return (
    <LeaveSheet
      onClose={onClose}
      isWaiting={employees.isLoading || employees.isError}
      whoseLeave={(choice) => (
        <EmployeePicker
          label={t('hr.leave.for')}
          employees={employees}
          options={[
            { value: me, label: t('hr.leave.myself') },
            ...employees.active.map(employeeOption),
          ]}
          {...choice}
        />
      )}
    />
  );
}
