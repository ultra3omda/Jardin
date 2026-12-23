import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { colors } from '@klasso/ui-mobile';
import {
  clearSelection,
  isAllSelected,
  selectAllStudents,
  selectionToArray,
  toggleStudent,
} from '@ecole-saas/shared';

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
      <Text style={{ fontSize: 13, color: colors.ink[500] }}>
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
        <Text style={{ marginStart: 'auto', fontSize: 12, color: colors.ink[500] }}>
          {value.length}/{students.length}
        </Text>
      </View>

      <ScrollView style={{ maxHeight: 280 }} keyboardShouldPersistTaps="handled">
        {students.map((s) => {
          const checked = selected.has(s.id);
          return (
            <Pressable
              key={s.id}
              onPress={() => onChange(selectionToArray(toggleStudent(selected, s.id)))}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 }}
              accessibilityRole="checkbox"
              accessibilityState={{ checked }}
              accessibilityLabel={`${s.firstName} ${s.lastName}`}
            >
              <View
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: 6,
                  borderWidth: 2,
                  borderColor: checked ? colors.action : colors.line,
                  backgroundColor: checked ? colors.action : colors.white,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {checked ? (
                  <Text style={{ color: colors.white, fontSize: 13, fontWeight: '900' }}>✓</Text>
                ) : null}
              </View>
              <Text style={{ fontSize: 14, color: colors.ink[900] }}>
                {s.firstName} {s.lastName}
              </Text>
            </Pressable>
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
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={{
        borderWidth: 1,
        borderColor: colors.line,
        borderRadius: 8,
        paddingHorizontal: 10,
        paddingVertical: 5,
        opacity: disabled ? 0.4 : 1,
      }}
    >
      <Text style={{ fontSize: 12, fontWeight: '600', color: colors.ink[900] }}>{label}</Text>
    </Pressable>
  );
}
