import type { ReactNode } from 'react';
import { Text } from 'react-native';

import { FormField, FormSheet, Picker, colors } from '@klasso/ui-mobile';
import { SheetFooter } from '@/components/ui/sheet-footer';
import { useLeaveBalance, type LeaveType } from '@/lib/api/hr';
import { isCalendarDay } from '@/lib/api/school-day';
import { EmployeePicker } from './employee-picker';
import { LEAVE_TYPE_LABELS, optionsOf } from './labels';
import { balanceText } from './texts';
import { employeeOption, useEmployees } from './use-employees';
import { useLeaveForm } from './use-leave-form';

const DAY = {
  placeholder: 'AAAA-MM-JJ',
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
  const { texts, problems, sending, change, send } = useLeaveForm(onClose);
  const { userId, type, startDate, endDate, reason } = texts;
  return (
    <FormSheet
      visible
      title="Demander un congé"
      onClose={onClose}
      footer={
        <SheetFooter
          submitLabel="Envoyer la demande"
          onSubmit={send}
          onCancel={onClose}
          saving={sending}
        />
      }
    >
      {whoseLeave?.({ value: userId, onChange: (chosen) => change({ userId: chosen }) })}
      <Picker
        label="Type de congé"
        required
        value={type}
        onChange={(chosen) => change({ type: chosen as LeaveType })}
        options={optionsOf(LEAVE_TYPE_LABELS)}
      />
      {type === 'PAID' ? <DaysLeft userId={userId} startDate={startDate} /> : null}
      <FormField
        label="Début"
        required
        value={startDate}
        onChangeText={(text) => change({ startDate: text })}
        error={problems.startDate}
        {...DAY}
      />
      <FormField
        label="Fin"
        required
        value={endDate}
        onChangeText={(text) => change({ endDate: text })}
        error={problems.endDate}
        hint="Le dernier jour de congé."
        {...DAY}
      />
      <FormField
        label="Motif"
        value={reason}
        onChangeText={(text) => change({ reason: text })}
        placeholder="Facultatif"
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

const MYSELF = { value: '', label: 'Moi-même' };

/** The direction asks for itself, or writes the request of somebody who told them. */
export function LeaveSheetForStaff({ onClose }: { onClose: () => void }) {
  const employees = useEmployees();
  return (
    <LeaveSheet
      onClose={onClose}
      whoseLeave={(choice) => (
        <EmployeePicker
          label="Pour"
          employees={employees}
          options={[MYSELF, ...employees.active.map(employeeOption)]}
          {...choice}
        />
      )}
    />
  );
}
