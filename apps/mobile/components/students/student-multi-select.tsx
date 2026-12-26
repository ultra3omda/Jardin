import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { Tap, Text } from '@klasso/ui-mobile';
import {
  TOUCH_TARGET_PX,
  clearSelection,
  isAllSelected,
  selectAllStudents,
  selectionToArray,
  toggleStudent,
} from '@ecole-saas/shared';
import { TickBox } from '@/components/ui/tick-box';

interface StudentLite {
  id: string;
  firstName: string;
  lastName: string;
}

interface StudentMultiSelectProps {
  students: StudentLite[];
  /** Controlled selection — ids currently checked. */
  value: string[];
  onChange: (ids: string[]) => void;
  emptyHint?: string;
}

/**
 * Reusable "pick students" control (mobile). Controlled: the parent decides the
 * initial selection (whole class for activity/photo, current set for transport,
 * …). Provides Tout / Aucun shortcuts, a counter and per-student toggles.
 * Shares its rules with web via @ecole-saas/shared.
 */
export function StudentMultiSelect({
  students,
  value,
  onChange,
  emptyHint,
}: StudentMultiSelectProps) {
  const { t } = useTranslation();
  const allIds = students.map((s) => s.id);
  const selected = new Set(value);
  const allChecked = isAllSelected(selected, allIds);

  if (students.length === 0) {
    return (
      <Text variant="hint" tone="muted">
        {emptyHint ?? t('students.none')}
      </Text>
    );
  }

  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
        <Shortcut
          label={t('common.all')}
          disabled={allChecked}
          onPress={() => onChange(selectionToArray(selectAllStudents(allIds)))}
        />
        <Shortcut
          label={t('common.none')}
          disabled={value.length === 0}
          onPress={() => onChange(selectionToArray(clearSelection()))}
        />
        <Text variant="hint" tone="muted" style={{ marginStart: 'auto' }}>
          {value.length}/{students.length}
        </Text>
      </View>

      <ScrollView style={{ maxHeight: 280 }} keyboardShouldPersistTaps="handled">
        {students.map(({ id, firstName, lastName }) => {
          const name = `${firstName} ${lastName}`;
          return (
            <TickBox
              key={id}
              name={name}
              isTicked={selected.has(id)}
              onToggle={() => onChange(selectionToArray(toggleStudent(selected, id)))}
              style={{ minHeight: TOUCH_TARGET_PX.mobile }}
            >
              <Text>{name}</Text>
            </TickBox>
          );
        })}
      </ScrollView>
    </View>
  );
}

interface ShortcutProps {
  label: string;
  disabled: boolean;
  onPress: () => void;
}

/** Ticks or clears the whole list. */
function Shortcut({ label, disabled, onPress }: ShortcutProps) {
  return (
    <Tap
      onPress={onPress}
      disabled={disabled}
      style={{ alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 }}
    >
      <Text variant="hintStrong" tone={disabled ? 'disabled' : 'action'}>
        {label}
      </Text>
    </Tap>
  );
}
