import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import { FormField, FormSheet, Picker, colors } from '@klasso/ui-mobile';
import { SheetFooter } from '@/components/ui/sheet-footer';
import { useLeaveBalance, type LeaveType } from '@/lib/api/hr';
import { isCalendarDay } from '@/lib/api/school-day';
import { EmployeePicker } from './employee-picker';
import { LEAVE_TYPES, namesOf, optionsOf } from './labels';
import { balanceText } from './texts';
import { employeeOption, useEmployees } from './use-employees';
import { useLeaveForm } from './use-leave-form';

const DAY = {
  autoCapitalize: 'none',
  keyboardType: 'numbers-and-punctuation',
} as const;

const MAX_REASON = 2000;

interface LeaveSheetProps {
  onClose: () => void;
  /** Lets the direction write the request of somebody else. */
  whoseLeave?: (choice: { value: string; onChange: (userId: string) => void }) => ReactNode;
}

/** Asks for days off, for oneself unless somebody else can be chosen. */
export function LeaveSheet({ onClose, whoseLeave }: LeaveSheetProps) {
  const { t } = useTranslation();
  const { texts, problems, sending, change, send } = useLeaveForm(onClose);
  const { userId, type, startDate, endDate, reason } = texts;
  const day = { ...DAY, placeholder: t('fields.dateFormat') };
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
        />
      }
    >
      {whoseLeave?.({ value: userId, onChange: (chosen) => change({ userId: chosen }) })}
      <Picker
        label={t('hr.leave.type')}
        required
        value={type}
        onChange={(chosen) => change({ type: chosen as LeaveType })}
        options={optionsOf(namesOf(LEAVE_TYPES))}
      />
      {type === 'PAID' ? <DaysLeft userId={userId} startDate={startDate} /> : null}
      <FormField
        label={t('hr.start')}
        required
        value={startDate}
        onChangeText={(text) => change({ startDate: text })}
        error={problems.startDate}
        {...day}
      />
      <FormField
        label={t('hr.end')}
        required
        value={endDate}
        onChangeText={(text) => change({ endDate: text })}
        error={problems.endDate}
        hint={t('hr.leave.lastDay')}
        {...day}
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
    <Text
      accessibilityLiveRegion="polite"
      style={{ fontSize: 13, lineHeight: 19, color: colors.ink[700], marginBottom: 14 }}
    >
      {balanceText(balance)}
    </Text>
  );
}

const MYSELF = '';

/** The direction asks for itself, or writes the request of somebody who told them. */
export function LeaveSheetForStaff({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const employees = useEmployees();
  return (
    <LeaveSheet
      onClose={onClose}
      whoseLeave={(choice) => (
        <EmployeePicker
          label={t('hr.leave.for')}
          employees={employees}
          options={[
            { value: MYSELF, label: t('hr.leave.myself') },
            ...employees.active.map(employeeOption),
          ]}
          {...choice}
        />
      )}
    />
  );
}
